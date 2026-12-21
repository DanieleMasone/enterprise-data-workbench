import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

// jsdom has no dialog methods. Playwright exercises native modality and focus containment.
HTMLDialogElement.prototype.showModal ??= function () {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close ??= function () {
  this.removeAttribute('open');
};
