import { type ComponentType, lazy, type LazyExoticComponent } from 'react';

/** A component whose code is loaded when it is first drawn, picked by name from its file. */
export const later = <Name extends string, Props extends object = object>(
  load: () => Promise<Record<Name, ComponentType<Props>>>,
  name: Name,
): LazyExoticComponent<ComponentType<Props>> =>
  lazy(async () => ({ default: (await load())[name] }));
