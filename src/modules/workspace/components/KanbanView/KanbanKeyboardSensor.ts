import { KeyboardSensor } from '@dnd-kit/core';

/** Makes the Kanban keyboard drag listener available as soon as the drag starts. */
export class KanbanKeyboardSensor extends KeyboardSensor {}

// @dnd-kit/core 6.3.1 starts the drag before a timer attaches the document keydown listener,
// so Escape can be lost while the handle already reports an active drag. Override only this
// private attachment hook and keep the upstream handlers and listener cleanup.
// https://github.com/clauderic/dnd-kit/blob/%40dnd-kit/core%406.3.1/packages/core/src/sensors/keyboard/KeyboardSensor.ts
Object.assign(KanbanKeyboardSensor.prototype, {
  attach(this: KeyboardSensor): void {
    const activationEvent = this['props'].event;

    // Ignore the initiating key as it bubbles to the document. Space and Enter also end a drag.
    this['listeners'].add('keydown', (event: Event) => {
      if (event !== activationEvent) {
        this['handleKeyDown'](event);
      }
    });
    this['windowListeners'].add('resize', this['handleCancel']);
    this['windowListeners'].add('visibilitychange', this['handleCancel']);
    this['handleStart']();
  },
});
