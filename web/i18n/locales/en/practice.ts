export const practice = {
  bar: 'Practice mode · changes here never touch the real plan',
  exit: 'Exit',
  open: 'Open the practice trip',
  replay: 'Replay the tutorial',
  reset: 'Reset the practice trip',
  resetTitle: 'Clear your whole practice trip?',
  resetBody:
    'Every activity, chat, and change in the practice trip goes back to how it began. The real plan is not touched.',
  resetConfirm: 'Reset the practice trip',
  resetting: 'Resetting…',
  keep: 'Keep it',
  resetDone: 'The practice trip is back to how it began',
  cardTitle: 'Take the quick tutorial?',
  cardBody: 'Four steps on the practice trip, without touching the real plan.',
  cardStart: 'Start',
  cardDismiss: 'Hide the tip',
  tryPractice: 'Try it on the practice trip',
  stepTitle: 'Step {{step}}/{{total}} · {{title}}',
  progress: 'Step {{step}} of {{total}}',
  steps: {
    add: {
      title: 'Add by hand',
      body: 'Tap Add, give it a name, then Save. This is the practice trip, so try anything.',
    },
    undo: {
      title: 'Undo',
      body: 'Every change can be undone. Press Undo on the notice that just appeared.',
    },
    talk: {
      title: 'Talk to the assistant',
      body: 'Tap the assistant field, then speak or type, such as “add pho tomorrow at 7”.',
    },
    talkOff: {
      title: 'The assistant is off',
      body: 'This step opens when the home computer is on. Go ahead to the next one.',
    },
    check: {
      title: 'The clock checks it off',
      body: 'When an activity’s time is up, the app checks it off. If that is wrong, tap the circle to fix it.',
    },
  },
  doneTitle: 'Tutorial done',
  doneBody:
    'You have tried everything. Stay on the practice trip as long as you like, or go back to the real plan.',
  next: 'Next',
  finish: 'Done',
  skip: 'Skip',
  skipTutorial: 'Skip the tutorial',
  exitPractice: 'Exit practice mode',
  stay: 'Stay and practice',
} as const
