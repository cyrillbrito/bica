export default {
  segmentedcontrol: {
    item: { ref: '[role=radiogroup]', ours: '[role=radiogroup]' },
    parts: {
      thumb: {
        ref: ':scope > span[aria-hidden]',
        ours: '[data-slot=segmented-control-indicator]',
      },
      checked: {
        ref: '[role=radio][aria-checked=true]',
        ours: '[role=radio][aria-checked=true]',
      },
      unchecked: {
        ref: '[role=radio][aria-checked=false]',
        ours: '[role=radio][aria-checked=false]',
      },
      forced: {
        ref: '[data-force] [role=radio]',
        ours: '[data-force] [role=radio]',
      },
      disabled: {
        ref: '[role=radio]:disabled',
        ours: '[role=radio][data-disabled]',
      },
    },
    typed: ['checked', 'unchecked', 'forced', 'disabled'],
  },
};
