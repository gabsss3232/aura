// Identidade visual da Mesa: papel, madeira e terracota.

export const lightTheme = {
  mode: 'claro',
  desk: '#F6F1E7', // tampo da mesa (fundo)
  surface: '#FFFDF8', // cartões, painéis
  surfaceAlt: '#EFE8DA',
  ink: '#2B2622', // texto principal
  inkSoft: '#6E655C', // texto secundário
  line: '#DCD3C3',
  dots: '#CFC5B2', // pontos/grade do fundo
  accent: '#D9663B', // terracota
  accentInk: '#FFFFFF',
  danger: '#C0392B',
  overlay: 'rgba(43,38,34,0.45)',
};

export const darkTheme = {
  mode: 'escuro',
  desk: '#1F1B18',
  surface: '#2A2521',
  surfaceAlt: '#352F2A',
  ink: '#F3ECE0',
  inkSoft: '#A99E90',
  line: '#473F38',
  dots: '#4A423B',
  accent: '#E8794D',
  accentInk: '#1F1B18',
  danger: '#E5675A',
  overlay: 'rgba(0,0,0,0.6)',
};

// Cores dos post-its.
export const NOTE_COLORS = [
  '#FFE27A', // amarelo
  '#FFC98B', // pêssego
  '#FF9E8A', // coral
  '#A8E6C3', // menta
  '#9CCBFF', // céu
  '#CDB7FF', // lilás
  '#FFFFFF', // branco
];

// Cores de caneta / marca-texto.
export const PEN_COLORS = [
  '#2B2622',
  '#D9663B',
  '#E0B000',
  '#2E9E6B',
  '#2F7DE1',
  '#8B5CF6',
  '#E5484D',
  '#FFFFFF',
];

export const BOARD_COLORS = [
  '#D9663B',
  '#E0B000',
  '#2E9E6B',
  '#2F7DE1',
  '#8B5CF6',
  '#E5484D',
];

// Categorias iniciais de uma mesa nova (nome + cor).
export const DEFAULT_CATEGORIES = [
  { id: 'cat-ideias', name: 'Ideias', color: '#FFE27A' },
  { id: 'cat-tarefas', name: 'Tarefas', color: '#A8E6C3' },
  { id: 'cat-duvidas', name: 'Dúvidas', color: '#FF9E8A' },
  { id: 'cat-refs', name: 'Referências', color: '#9CCBFF' },
];

// Tinta fixa para texto dentro de post-its (sempre sobre fundo claro).
export const NOTE_INK = '#2B2622';
