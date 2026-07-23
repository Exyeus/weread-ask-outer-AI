export interface ExternalAiTarget {
  id: string;
  name: string;
  url: string;
}

export interface WindowLayout {
  aiWidthRatio: number;
  minAiWidth: number;
  minReaderWidth: number;
}

export interface ExternalAiWindowPort {
  openOrFocus(
    target: ExternalAiTarget,
    layout: WindowLayout,
  ): Promise<{ reused: boolean }>;
}
