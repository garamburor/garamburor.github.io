export interface StepProps {
  /** True while this Step is the one in view (and the Page isn't Exiting). */
  shown: boolean;
  /** Position of the Step in the column (0 = Step 1). */
  step: number;
  /** Called when the Step's show or hide animation has finished. */
  onSettled: (step: number, shown: boolean) => void;
}

/** Legacy fade: 300 ms, ease-in, keeping the end state. */
export const FADE: KeyframeAnimationOptions = {
  duration: 300,
  easing: 'ease-in',
  fill: 'both',
};
