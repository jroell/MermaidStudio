export interface DiagramExample {
  id: string;
  name: string;
  code: string;
}

export enum ViewMode {
  Split = 'SPLIT',
  EditorOnly = 'EDITOR',
  ViewOnly = 'VIEW',
}
