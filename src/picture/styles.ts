import type { FontFamily } from './fonts';

type Pair = readonly [fill: string, border: string];

export type StyleId = 'studio' | 'ink' | 'blueprint' | 'riso' | 'night' | 'sketch';

export type Style = {
  id: StyleId;
  name: string;
  paper: string;
  ink: string;
  line: string;
  muted: string;
  note: Pair;
  group: Pair;
  series: readonly Pair[];
  lines: readonly string[];
  /** CSS font stack the diagram is drawn and measured in. */
  font: string;
  /** The self-hosted face the stack starts with, or null for a system font. */
  face: FontFamily | null;
  weight: '400' | '500';
  stroke: number;
  radius: number;
  /** Pale lines on dark paper, which would vanish on white. */
  dark?: boolean;
  /** Hand-drawn outlines. */
  hand?: boolean;
};

const SANS = { font: 'Barlow, Arial, sans-serif', face: 'Barlow', weight: '500' } as const;
const ARIAL = { font: 'Arial, Helvetica, sans-serif', face: null, weight: '400' } as const;
const MONO = { font: '"JetBrains Mono", ui-monospace, monospace', face: 'JetBrains Mono', weight: '400' } as const;
const HAND = { font: '"Shantell Sans", "Comic Sans MS", cursive', face: 'Shantell Sans', weight: '400' } as const;

export const STYLES: Record<StyleId, Style> = {
  studio: {
    id: 'studio',
    name: 'Studio',
    paper: '#FFFFFF',
    ink: '#12302D',
    line: '#3B5552',
    muted: '#5B6E6B',
    note: ['#FFEDB3', '#C79A17'],
    group: ['#F4F7F6', '#B9C9C6'],
    ...SANS,
    stroke: 1.5,
    radius: 6,
    lines: ['#0E6F69', '#C2452A', '#A87B00', '#3565B0', '#8A4FA3', '#6B7A18', '#8C6B40', '#4F6475'],
    series: [
      ['#E0F0ED', '#0E6F69'],
      ['#FFEDB3', '#A87B00'],
      ['#FFDFD6', '#C2452A'],
      ['#DDE8FA', '#3565B0'],
      ['#EFE2F5', '#8A4FA3'],
      ['#E9EFC9', '#6B7A18'],
      ['#F1E7DA', '#8C6B40'],
      ['#E2E8ED', '#4F6475'],
    ],
  },
  ink: {
    id: 'ink',
    name: 'Ink',
    paper: '#FFFFFF',
    ink: '#111111',
    line: '#111111',
    muted: '#555555',
    note: ['#EFEFEF', '#111111'],
    group: ['#FFFFFF', '#777777'],
    ...ARIAL,
    stroke: 1.5,
    radius: 0,
    lines: ['#111111', '#8A8A8A', '#555555', '#B0B0B0', '#333333', '#777777', '#9C9C9C', '#444444'],
    series: [
      ['#FFFFFF', '#111111'],
      ['#E6E6E6', '#111111'],
      ['#CFCFCF', '#111111'],
      ['#F4F4F4', '#111111'],
      ['#DADADA', '#111111'],
      ['#C2C2C2', '#111111'],
      ['#EDEDED', '#111111'],
      ['#B5B5B5', '#111111'],
    ],
  },
  blueprint: {
    id: 'blueprint',
    name: 'Blueprint',
    paper: '#143F87',
    ink: '#EEF4FF',
    line: '#BBD3FF',
    muted: '#BBD3FF',
    note: ['#1E56AE', '#BBD3FF'],
    group: ['#103573', '#7FA8EC'],
    ...MONO,
    stroke: 1.25,
    radius: 0,
    dark: true,
    lines: ['#BBD3FF', '#6FA3FF', '#FFFFFF', '#8FC7E8', '#A9B9F5', '#7FE0E0', '#D5E3FF', '#5E8FE6'],
    series: [
      ['#143F87', '#BBD3FF'],
      ['#2760B6', '#BBD3FF'],
      ['#0E2F66', '#BBD3FF'],
      ['#1E56AE', '#BBD3FF'],
      ['#103573', '#BBD3FF'],
      ['#2459A8', '#BBD3FF'],
      ['#0B2650', '#BBD3FF'],
      ['#1A4B9B', '#BBD3FF'],
    ],
  },
  riso: {
    id: 'riso',
    name: 'Two inks',
    paper: '#FAF8F5',
    ink: '#1C2166',
    line: '#1C2166',
    muted: '#4A4E8C',
    note: ['#FFD0C9', '#1C2166'],
    group: ['#FFEDEA', '#1C2166'],
    ...SANS,
    stroke: 2,
    radius: 10,
    lines: ['#1C2166', '#F0604F', '#8F95DD', '#B8392B', '#5A61B8', '#FF9A8F', '#3A4090', '#D98C84'],
    series: [
      ['#FF8A7D', '#1C2166'],
      ['#C9CCF2', '#1C2166'],
      ['#FFD0C9', '#1C2166'],
      ['#A7ACE6', '#1C2166'],
      ['#FFAFA5', '#1C2166'],
      ['#E4E5F8', '#1C2166'],
      ['#FFE4E0', '#1C2166'],
      ['#8F95DD', '#1C2166'],
    ],
  },
  night: {
    id: 'night',
    name: 'Night',
    paper: '#101517',
    ink: '#E8EFEE',
    line: '#9FB3B0',
    muted: '#9FB3B0',
    note: ['#3B3213', '#E3B341'],
    group: ['#161D20', '#3C4C4F'],
    ...SANS,
    stroke: 1.5,
    radius: 6,
    dark: true,
    lines: ['#5FC9BE', '#F08A6E', '#E3B341', '#7FB0F5', '#C79BE6', '#B4C552', '#D3AC7C', '#9BB1C2'],
    series: [
      ['#17302E', '#5FC9BE'],
      ['#3B3213', '#E3B341'],
      ['#40231C', '#F08A6E'],
      ['#1B2C47', '#7FB0F5'],
      ['#33234A', '#C79BE6'],
      ['#2C3315', '#B4C552'],
      ['#382C1D', '#D3AC7C'],
      ['#253038', '#9BB1C2'],
    ],
  },
  sketch: {
    id: 'sketch',
    name: 'Sketch',
    paper: '#FFFFFF',
    ink: '#232323',
    line: '#232323',
    muted: '#5C5C5C',
    note: ['#D6EAFF', '#232323'],
    group: ['#F7F7F7', '#8A8A8A'],
    ...HAND,
    stroke: 1.5,
    radius: 6,
    hand: true,
    lines: ['#232323', '#D9542F', '#2F7FC1', '#4E9A3F', '#8A5BC4', '#C98A1B', '#777777', '#2F9C93'],
    series: [
      ['#FFF0A8', '#232323'],
      ['#CFE6FF', '#232323'],
      ['#FFD6CE', '#232323'],
      ['#D6F0CC', '#232323'],
      ['#E9DBF7', '#232323'],
      ['#FFE0BD', '#232323'],
      ['#E6E6E6', '#232323'],
      ['#CDEEEA', '#232323'],
    ],
  },
};

/** In the order the style picker shows them. */
export const STYLE_IDS: readonly StyleId[] = ['studio', 'ink', 'blueprint', 'riso', 'night', 'sketch'];

export function isStyleId(value: string): value is StyleId {
  return (STYLE_IDS as readonly string[]).includes(value);
}
