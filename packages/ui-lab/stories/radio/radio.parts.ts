export default {
  radio: {
    item: { ref: 'label', ours: 'label' },
    parts: {
      dot: { ref: 'span[aria-hidden]', ours: '[role=radio]' },
      surface: {
        ref: 'span[aria-hidden] > span:nth-child(1)',
        ours: '[role=radio] > span:nth-child(1)',
      },
      fill: {
        ref: 'span[aria-hidden] > span:nth-child(2)',
        ours: '[role=radio] > span:nth-child(2)',
      },
      center: {
        ref: 'span[aria-hidden] > span:nth-child(3)',
        ours: '[role=radio] > span:nth-child(3)',
      },
    },
  },
};
