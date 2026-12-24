import type { Style } from './styles';

type Variables = Record<string, unknown>;

/** Turns one style record into every theme variable Mermaid reads. */
export function themeVariables(style: Style): Variables {
  return {
    ...baseVariables(style),
    ...sequenceVariables(style),
    ...stateVariables(style),
    ...ganttVariables(style),
    ...scaleVariables(style),
    ...gitVariables(style),
    ...pieVariables(style),
    ...quadrantVariables(style),
    ...xyChartVariables(style),
    ...timelineAndMindmapVariables(style),
  };
}

/** The i-th color of a style's series, repeating after the last one. */
const fill = (style: Style, i: number) => style.series[i % style.series.length]![0];
const border = (style: Style, i: number) => style.series[i % style.series.length]![1];
const lineColor = (style: Style, i: number) => style.lines[i % style.lines.length]!;

const repeat = <T>(length: number, value: (i: number) => T) => Array.from({ length }, (_, i) => value(i));
const same = (keys: readonly string[], value: string): Variables => Object.fromEntries(keys.map((k) => [k, value]));

function baseVariables(s: Style): Variables {
  return {
    darkMode: s.dark ?? false,
    fontFamily: s.font,
    fontSize: '16px',
    fontWeight: s.weight,
    background: s.paper,
    primaryColor: fill(s, 0),
    primaryTextColor: s.ink,
    primaryBorderColor: border(s, 0),
    mainBkg: fill(s, 0),
    nodeBorder: border(s, 0),
    nodeTextColor: s.ink,
    textColor: s.ink,
    titleColor: s.ink,
    secondaryColor: fill(s, 1),
    secondaryBorderColor: border(s, 1),
    secondaryTextColor: s.ink,
    tertiaryColor: s.group[0],
    tertiaryBorderColor: s.group[1],
    tertiaryTextColor: s.ink,
    lineColor: s.line,
    clusterBkg: s.group[0],
    clusterBorder: s.group[1],
    edgeLabelBackground: s.paper,
    noteBkgColor: s.note[0],
    noteTextColor: s.ink,
    noteBorderColor: s.note[1],
    strokeWidth: `${s.stroke}`,
    radius: `${s.radius}`,
  };
}

function sequenceVariables(s: Style): Variables {
  return {
    actorTextColor: s.ink,
    actorLineColor: s.group[1],
    signalColor: s.line,
    signalTextColor: s.ink,
    labelBoxBkgColor: s.note[0],
    labelBoxBorderColor: s.note[1],
    labelTextColor: s.ink,
    loopTextColor: s.ink,
    activationBkgColor: fill(s, 1),
    activationBorderColor: border(s, 1),
  };
}

/** State diagrams, and the striped rows of class and database diagrams. */
function stateVariables(s: Style): Variables {
  return {
    transitionColor: s.line,
    transitionLabelColor: s.ink,
    stateLabelColor: s.ink,
    rowBkg: s.paper,
    rowAltBkg: s.group[0],
  };
}

function ganttVariables(s: Style): Variables {
  return {
    sectionBkgColor: s.group[0],
    altSectionBkgColor: s.paper,
    sectionBkgColor2: s.group[0],
    excludeBkgColor: s.group[0],
    gridColor: s.group[1],
    todayLineColor: border(s, 2),
    taskBkgColor: fill(s, 0),
    taskBorderColor: border(s, 0),
    activeTaskBkgColor: fill(s, 1),
    activeTaskBorderColor: border(s, 1),
    doneTaskBkgColor: fill(s, 7),
    doneTaskBorderColor: border(s, 7),
    critBkgColor: fill(s, 2),
    critBorderColor: border(s, 2),
    ...same(['taskTextColor', 'critTextColor', 'taskTextOutsideColor', 'taskTextDarkColor'], s.ink),
  };
}

function scaleVariables(s: Style): Variables {
  return {
    scaleLabelColor: s.ink,
    cScale: repeat(12, (i) => fill(s, i)),
    cScaleInv: repeat(12, (i) => border(s, i)),
    cScaleLabel: repeat(12, () => s.ink),
  };
}

function gitVariables(s: Style): Variables {
  return {
    git: repeat(8, (i) => lineColor(s, i)),
    gitInv: repeat(8, () => s.paper),
    gitBranchLabel: repeat(8, (i) => labelOn(lineColor(s, i), s)),
    ...Object.fromEntries(repeat(7, (i) => [`gitBranchLabelBkg${i + 1}`, border(s, i + 1)])),
    commitLabelColor: s.ink,
    commitLabelBackground: s.group[0],
    commitLabelFontSize: '13',
    tagLabelColor: s.ink,
    tagLabelBackground: s.note[0],
    tagLabelBorder: s.note[1],
    tagLabelFontSize: '12',
  };
}

function pieVariables(s: Style): Variables {
  // Slices are told apart by a paper-colored gap, except where the fills are too close to paper.
  const gap = s.paper === '#FFFFFF' && !s.hand && s.id !== 'ink';
  return {
    ...same(['pieTitleTextColor', 'pieSectionTextColor', 'pieLegendTextColor'], s.ink),
    pieStrokeColor: gap ? s.paper : border(s, 0),
    pieOuterStrokeColor: 'transparent',
    pieOpacity: '1',
    ...Object.fromEntries(repeat(12, (i) => [`pie${i + 1}`, fill(s, i)])),
    ...Object.fromEntries(repeat(12, (i) => [`pieStroke${i + 1}`, border(s, i)])),
  };
}

function quadrantVariables(s: Style): Variables {
  return {
    quadrant1Fill: fill(s, 1),
    quadrant2Fill: fill(s, 0),
    quadrant3Fill: s.paper,
    quadrant4Fill: s.group[0],
    quadrantPointFill: border(s, 2),
    quadrantInternalBorderStrokeFill: s.group[1],
    quadrantExternalBorderStrokeFill: s.line,
    ...same(
      [
        'quadrant1TextFill',
        'quadrant2TextFill',
        'quadrant3TextFill',
        'quadrant4TextFill',
        'quadrantPointTextFill',
        'quadrantXAxisTextFill',
        'quadrantYAxisTextFill',
        'quadrantTitleFill',
      ],
      s.ink,
    ),
  };
}

function xyChartVariables(s: Style): Variables {
  return {
    xyChartBackgroundColor: s.paper,
    xyChartPlotColorPalette: [fill(s, 1), ...s.lines].join(','),
    xyChartBarStrokeColor: border(s, 1),
    ...same(
      [
        'xyChartTitleColor',
        'xyChartXAxisTitleColor',
        'xyChartXAxisLabelColor',
        'xyChartYAxisTitleColor',
        'xyChartYAxisLabelColor',
        'xyChartLegendTextColor',
      ],
      s.ink,
    ),
    ...same(
      ['xyChartXAxisTickColor', 'xyChartXAxisLineColor', 'xyChartYAxisTickColor', 'xyChartYAxisLineColor'],
      s.line,
    ),
  };
}

function timelineAndMindmapVariables(s: Style): Variables {
  return {
    timelineTintedBoxes: true,
    mindmapTintedNodes: true,
    mindmapOutlinedNodes: true,
    mindmapRoundedNodes: true,
    mindmapBorderEdges: true,
    ...Object.fromEntries(repeat(12, (i) => [`timelineSlotFill${i}`, fill(s, i)])),
    ...Object.fromEntries(repeat(12, (i) => [`timelineSlotBorder${i}`, border(s, i)])),
    ...Object.fromEntries(repeat(11, (i) => [`mindmapSectionFill${i + 1}`, fill(s, i + 1)])),
    ...Object.fromEntries(repeat(11, (i) => [`mindmapSectionBorder${i + 1}`, border(s, i + 1)])),
  };
}

/** The style's paper or ink, whichever reads better on a solid color, else black or white. */
function labelOn(background: string, s: Style): string {
  const own = higherContrast(background, s.paper, s.ink);
  return contrast(background, own) >= 4.5 ? own : higherContrast(background, '#000000', '#FFFFFF');
}

function higherContrast(background: string, a: string, b: string): string {
  return contrast(background, a) >= contrast(background, b) ? a : b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

function luminance(hex: string): number {
  const rgb = parseInt(hex.slice(1), 16);
  return 0.2126 * linear(rgb >> 16) + 0.7152 * linear((rgb >> 8) & 255) + 0.0722 * linear(rgb & 255);
}

/** One sRGB channel, 0 to 255, as linear light. */
function linear(channel: number): number {
  const v = channel / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
