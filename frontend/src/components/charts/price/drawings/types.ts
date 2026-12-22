/** A place on the chart that stays valid for every bar length. */
export interface Anchor {
  time: number;
  price: number;
}

export type Shape =
  | 'horizontal'
  | 'vertical'
  | 'trend'
  | 'ray'
  | 'channel'
  | 'fibonacci'
  | 'rectangle'
  | 'text';

export interface Drawing {
  id: string;
  shape: Shape;
  points: Anchor[];
  text?: string;
  /** Drawn by the agent, not by hand. */
  byAgent?: boolean;
}

/** Clicks each shape needs. */
export const POINTS: Record<Shape, number> = {
  horizontal: 1,
  vertical: 1,
  trend: 2,
  ray: 2,
  channel: 3,
  fibonacci: 2,
  rectangle: 2,
  text: 1,
};
