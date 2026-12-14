import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import { loadBoard, saveBoard, saveCamera, renameBoard, uid } from '../services/database';
import { NOTE_COLORS } from '../colors';

// ---------------------------------------------------------------------------
// Estado de UMA mesa aberta. Tipos de elemento (campo "type"):
//   note   -> post-it (título, texto, lista, cor, forma, categoria)
//   frame  -> moldura que agrupa post-its
//   image  -> imagem
//   stroke -> traço de desenho (caneta, marca-texto, linha, seta, retângulo, elipse)
//   link   -> ligação (linha ou seta) entre dois elementos
// ---------------------------------------------------------------------------

const BoardContext = createContext(null);

const initial = {
  loaded: false,
  missing: false,
  name: '',
  color: '#D9663B',
  camera: { x: 0, y: 0, k: 1 },
  elements: [],
  categories: [],
  selectedId: null,
  tool: 'select',
  penColor: '#2B2622',
  penWidth: 4,
  lastNoteColor: NOTE_COLORS[0],
  focusCategory: null,
  connectFrom: null,
  past: [],
  future: [],
  rev: 0, // sobe a cada alteração de conteúdo (dispara o autosave)
  camRev: 0, // sobe a cada movimento da câmera
};

const MAX_HISTORY = 60;

function commit(s, elements, extra = {}) {
  return {
    ...s,
    ...extra,
    elements,
    past: [...s.past.slice(-(MAX_HISTORY - 1)), s.elements],
    future: [],
    rev: s.rev + 1,
  };
}

function reducer(s, a) {
  switch (a.type) {
    case 'load':
      if (!a.board) return { ...initial, loaded: true, missing: true };
      return {
        ...initial,
        loaded: true,
        name: a.board.name,
        color: a.board.color,
        camera: a.board.camera,
        elements: a.board.elements,
        categories: a.board.categories,
      };

    case 'setCamera':
      return { ...s, camera: a.camera, camRev: s.camRev + 1 };

    case 'setTool':
      return {
        ...s,
        tool: a.tool,
        connectFrom: null,
        selectedId: a.tool === 'select' || a.tool === 'connect' ? s.selectedId : null,
      };

    case 'setPen':
      return { ...s, penColor: a.color ?? s.penColor, penWidth: a.width ?? s.penWidth };

    case 'select':
      return { ...s, selectedId: a.id, connectFrom: null };

    case 'setConnectFrom':
      return { ...s, connectFrom: a.id };

    case 'setFocus':
      return { ...s, focusCategory: s.focusCategory === a.id ? null : a.id };

    case 'rename':
      return { ...s, name: a.name };

    // Guarda o estado atual no histórico (antes de arrastar, redimensionar, editar).
    case 'snapshot':
      return {
        ...s,
        past: [...s.past.slice(-(MAX_HISTORY - 1)), s.elements],
        future: [],
      };

    // Alteração contínua (sem histórico): arrastar, digitar, redimensionar.
    case 'patch':
      return {
        ...s,
        elements: s.elements.map((e) => (e.id === a.id ? { ...e, ...a.patch } : e)),
        rev: s.rev + 1,
      };

    case 'setPositions':
      return {
        ...s,
        elements: s.elements.map((e) => (a.map[e.id] ? { ...e, ...a.map[e.id] } : e)),
        rev: s.rev + 1,
      };

    case 'add': {
      const extra = a.select ? { selectedId: a.element.id } : {};
      if (a.element.type === 'note') extra.lastNoteColor = a.element.color;
      return commit(s, [...s.elements, a.element], extra);
    }

    case 'remove': {
      const els = s.elements.filter(
        (e) => e.id !== a.id && !(e.type === 'link' && (e.from === a.id || e.to === a.id))
      );
      return commit(s, els, { selectedId: s.selectedId === a.id ? null : s.selectedId });
    }

    case 'removeMany': {
      const ids = new Set(a.ids);
      return commit(
        s,
        s.elements.filter((e) => !ids.has(e.id)),
        {}
      );
    }

    case 'toFront': {
      const el = s.elements.find((e) => e.id === a.id);
      if (!el) return s;
      return commit(s, [...s.elements.filter((e) => e.id !== a.id), el]);
    }

    case 'toBack': {
      const el = s.elements.find((e) => e.id === a.id);
      if (!el) return s;
      return commit(s, [el, ...s.elements.filter((e) => e.id !== a.id)]);
    }

    case 'toggleLink': {
      // Ciclo: nenhuma -> seta -> linha -> nenhuma (na direção from -> to).
      const existing = s.elements.find(
        (e) => e.type === 'link' && e.from === a.from && e.to === a.to
      );
      if (!existing) {
        const link = { id: uid(), type: 'link', from: a.from, to: a.to, style: 'arrow', color: s.penColor };
        return commit(s, [...s.elements, link], { connectFrom: null });
      }
      if (existing.style === 'arrow') {
        return commit(
          s,
          s.elements.map((e) => (e.id === existing.id ? { ...e, style: 'line' } : e)),
          { connectFrom: null }
        );
      }
      return commit(
        s,
        s.elements.filter((e) => e.id !== existing.id),
        { connectFrom: null }
      );
    }

    case 'undo': {
      if (!s.past.length) return s;
      const prev = s.past[s.past.length - 1];
      return {
        ...s,
        elements: prev,
        past: s.past.slice(0, -1),
        future: [s.elements, ...s.future].slice(0, MAX_HISTORY),
        selectedId: prev.some((e) => e.id === s.selectedId) ? s.selectedId : null,
        rev: s.rev + 1,
      };
    }

    case 'redo': {
      if (!s.future.length) return s;
      const next = s.future[0];
      return {
        ...s,
        elements: next,
        future: s.future.slice(1),
        past: [...s.past, s.elements].slice(-MAX_HISTORY),
        selectedId: next.some((e) => e.id === s.selectedId) ? s.selectedId : null,
        rev: s.rev + 1,
      };
    }

    // ----- Categorias (nome + cor; as categorias organizam os post-its por cor) -----
    case 'addCategory':
      return {
        ...s,
        categories: [...s.categories, a.category],
        rev: s.rev + 1,
      };

    case 'updateCategory':
      return {
        ...s,
        categories: s.categories.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)),
        // Mudou a cor da categoria? Os post-its dela acompanham.
        elements: a.patch.color
          ? s.elements.map((e) =>
              e.type === 'note' && e.categoryId === a.id ? { ...e, color: a.patch.color } : e
            )
          : s.elements,
        rev: s.rev + 1,
      };

    case 'removeCategory':
      return {
        ...s,
        categories: s.categories.filter((c) => c.id !== a.id),
        elements: s.elements.map((e) =>
          e.type === 'note' && e.categoryId === a.id ? { ...e, categoryId: null } : e
        ),
        focusCategory: s.focusCategory === a.id ? null : s.focusCategory,
        rev: s.rev + 1,
      };

    default:
      return s;
  }
}

export function BoardProvider({ boardId, children }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const [saveState, setSaveState] = useState('salvo'); // salvo | salvando
  const stateRef = useRef(state);
  stateRef.current = state;

  const savedRev = useRef(0);
  const savedCamRev = useRef(0);
  const timer = useRef(null);
  const camTimer = useRef(null);

  // ----- Carregar -----
  useEffect(() => {
    let alive = true;
    loadBoard(boardId).then((board) => {
      if (alive) dispatch({ type: 'load', board });
    });
    return () => {
      alive = false;
    };
  }, [boardId]);

  // ----- Salvamento automático -----
  const flush = useCallback(async () => {
    const s = stateRef.current;
    if (!s.loaded || s.missing) return;
    if (s.rev !== savedRev.current) {
      const rev = s.rev;
      setSaveState('salvando');
      try {
        await saveBoard(boardId, {
          camera: s.camera,
          categories: s.categories,
          elements: s.elements,
        });
        savedRev.current = rev;
        savedCamRev.current = s.camRev;
      } finally {
        setSaveState(stateRef.current.rev === savedRev.current ? 'salvo' : 'salvando');
      }
    } else if (s.camRev !== savedCamRev.current) {
      savedCamRev.current = s.camRev;
      await saveCamera(boardId, s.camera);
    }
  }, [boardId]);

  useEffect(() => {
    if (!state.loaded || state.rev === savedRev.current) return;
    setSaveState('salvando');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
    return () => clearTimeout(timer.current);
  }, [state.rev, state.loaded, flush]);

  useEffect(() => {
    if (!state.loaded || state.camRev === savedCamRev.current) return;
    clearTimeout(camTimer.current);
    camTimer.current = setTimeout(flush, 1500);
    return () => clearTimeout(camTimer.current);
  }, [state.camRev, state.loaded, flush]);

  // Salva ao sair da tela e quando o app/aba vai para segundo plano.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') flush();
    });
    let onHide;
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      onHide = () => {
        if (document.visibilityState === 'hidden') flush();
      };
      document.addEventListener('visibilitychange', onHide);
    }
    return () => {
      sub.remove();
      if (onHide) document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [flush]);

  // ----- Ações -----
  const actions = useMemo(() => {
    const get = () => stateRef.current;

    const centerOf = (w, h, x, y) => ({ x: x - w / 2, y: y - h / 2 });

    return {
      getState: get,
      setCamera: (camera) => dispatch({ type: 'setCamera', camera }),
      setTool: (tool) => dispatch({ type: 'setTool', tool }),
      setPen: (p) => dispatch({ type: 'setPen', ...p }),
      select: (id) => dispatch({ type: 'select', id }),
      setConnectFrom: (id) => dispatch({ type: 'setConnectFrom', id }),
      setFocus: (id) => dispatch({ type: 'setFocus', id }),
      snapshot: () => dispatch({ type: 'snapshot' }),
      patch: (id, patch) => dispatch({ type: 'patch', id, patch }),
      setPositions: (map) => dispatch({ type: 'setPositions', map }),
      remove: (id) => dispatch({ type: 'remove', id }),
      removeMany: (ids) => dispatch({ type: 'removeMany', ids }),
      toFront: (id) => dispatch({ type: 'toFront', id }),
      toBack: (id) => dispatch({ type: 'toBack', id }),
      toggleLink: (from, to) => dispatch({ type: 'toggleLink', from, to }),
      undo: () => dispatch({ type: 'undo' }),
      redo: () => dispatch({ type: 'redo' }),

      addNote: (wx, wy, extra = {}) => {
        const w = 200;
        const h = 160;
        const pos = centerOf(w, h, wx, wy);
        const el = {
          id: uid(),
          type: 'note',
          x: pos.x,
          y: pos.y,
          w,
          h,
          color: get().lastNoteColor,
          shape: 'retangulo',
          title: '',
          text: '',
          items: [],
          categoryId: null,
          ...extra,
        };
        dispatch({ type: 'add', element: el, select: true });
        return el.id;
      },

      addFrame: (wx, wy) => {
        const w = 460;
        const h = 340;
        const pos = centerOf(w, h, wx, wy);
        const el = {
          id: uid(),
          type: 'frame',
          x: pos.x,
          y: pos.y,
          w,
          h,
          color: '#D9663B',
          title: 'Grupo',
        };
        // Molduras ficam no fundo para não cobrir os post-its.
        dispatch({ type: 'add', element: el, select: true });
        dispatch({ type: 'toBack', id: el.id });
        return el.id;
      },

      addImage: (wx, wy, uri, iw, ih) => {
        const maxW = 300;
        const ratio = iw && ih ? ih / iw : 0.75;
        const w = Math.min(maxW, iw || maxW);
        const h = w * ratio;
        const pos = centerOf(w, h, wx, wy);
        const el = { id: uid(), type: 'image', x: pos.x, y: pos.y, w, h, uri };
        dispatch({ type: 'add', element: el, select: true });
        return el.id;
      },

      addStroke: (stroke) => dispatch({ type: 'add', element: { id: uid(), type: 'stroke', ...stroke } }),

      duplicate: (id) => {
        const el = get().elements.find((e) => e.id === id);
        if (!el || el.type === 'link' || el.type === 'stroke') return;
        const copy = {
          ...el,
          id: uid(),
          x: el.x + 28,
          y: el.y + 28,
          items: el.items ? el.items.map((i) => ({ ...i, id: uid() })) : undefined,
        };
        dispatch({ type: 'add', element: copy, select: true });
      },

      addCategory: (name, color) => {
        const category = { id: uid(), name, color };
        dispatch({ type: 'addCategory', category });
        return category.id;
      },
      updateCategory: (id, patch) => dispatch({ type: 'updateCategory', id, patch }),
      removeCategory: (id) => dispatch({ type: 'removeCategory', id }),

      rename: (name) => {
        dispatch({ type: 'rename', name });
        renameBoard(boardId, name);
      },
    };
  }, [boardId]);

  const value = useMemo(
    () => ({ ...state, saveState, actions, canUndo: state.past.length > 0, canRedo: state.future.length > 0 }),
    [state, saveState, actions]
  );

  return <BoardContext.Provider value={value}>{children}</BoardContext.Provider>;
}

export const useBoard = () => useContext(BoardContext);
