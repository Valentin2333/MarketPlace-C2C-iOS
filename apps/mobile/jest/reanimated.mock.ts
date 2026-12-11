import { View } from "react-native";

type Builder = {
  springify: () => Builder;
  damping: (value: number) => Builder;
  stiffness: (value: number) => Builder;
  duration: (value: number) => Builder;
  delay: (value: number) => Builder;
  easing: (value: unknown) => Builder;
  withInitialValues: (value: unknown) => Builder;
};

function builder(): Builder {
  const self: Builder = {
    springify: () => self,
    damping: () => self,
    stiffness: () => self,
    duration: () => self,
    delay: () => self,
    easing: () => self,
    withInitialValues: () => self,
  };
  return self;
}

function identity<T>(value: T): T {
  return value;
}

function lastOf<T>(...values: T[]): T | undefined {
  return values[values.length - 1];
}

const easingFn = (t: number) => t;

export const Easing = {
  linear: easingFn,
  ease: easingFn,
  quad: easingFn,
  cubic: easingFn,
  in: (fn: unknown) => fn,
  out: (fn: unknown) => fn,
  inOut: (fn: unknown) => fn,
  bezier: () => easingFn,
};

export function useSharedValue<T>(initial: T) {
  return { value: initial, get: () => initial, set: () => undefined };
}

export function useAnimatedStyle<T>(factory: () => T): T {
  return factory();
}

export function useReducedMotion(): boolean {
  return false;
}

export const cancelAnimation = (): undefined => undefined;

export const withTiming = identity;
export const withSpring = identity;
export const withDelay = <T>(_delay: number, value: T): T => value;
export const withRepeat = identity;
export const withSequence = lastOf;

export const FadeIn = builder();
export const FadeOut = builder();
export const FadeInDown = builder();
export const FadeOutDown = builder();
export const FadeInUp = builder();
export const FadeOutUp = builder();
export const LinearTransition = builder();

export function createAnimatedComponent<T>(component: T): T {
  return component;
}

const Animated = {
  View,
  createAnimatedComponent,
};

export default Animated;
