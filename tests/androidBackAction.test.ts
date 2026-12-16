import test from 'node:test';
import assert from 'node:assert/strict';
import { AndroidBackContext, resolveAndroidBackAction } from '../src/utils/androidBackAction';

const base: AndroidBackContext = {
  handoffOpen: false,
  settingsOpen: false,
  aiDrawerOpen: false,
  previewMode: 'canvas',
  bottomFullscreen: 'none',
  bottomOpen: false,
  rightOpen: false,
  leftOpen: false,
  screen: 'canvas',
};

test('closes the top-level handoff before other workspace surfaces', () => {
  assert.equal(resolveAndroidBackAction({ ...base, handoffOpen: true, settingsOpen: true }), 'close_handoff');
});

test('closes settings and AI drawer before changing workspace mode', () => {
  assert.equal(resolveAndroidBackAction({ ...base, settingsOpen: true, previewMode: 'prototype' }), 'close_settings');
  assert.equal(resolveAndroidBackAction({ ...base, aiDrawerOpen: true, previewMode: 'prototype' }), 'close_ai_drawer');
});

test('returns from preview before dismissing docked panels', () => {
  assert.equal(resolveAndroidBackAction({ ...base, previewMode: 'prototype', bottomOpen: true }), 'exit_preview');
  assert.equal(resolveAndroidBackAction({ ...base, previewMode: 'responsive' }), 'exit_preview');
});

test('dismisses fullscreen and panels in order', () => {
  assert.equal(resolveAndroidBackAction({ ...base, bottomFullscreen: 'pages', bottomOpen: true }), 'close_bottom_fullscreen');
  assert.equal(resolveAndroidBackAction({ ...base, bottomOpen: true, rightOpen: true }), 'close_bottom_panel');
  assert.equal(resolveAndroidBackAction({ ...base, rightOpen: true, leftOpen: true }), 'close_right_panel');
  assert.equal(resolveAndroidBackAction({ ...base, leftOpen: true }), 'close_left_panel');
});

test('returns to project hub before exiting the Android app', () => {
  assert.equal(resolveAndroidBackAction(base), 'return_to_projects');
  assert.equal(resolveAndroidBackAction({ ...base, screen: 'new_project' }), 'exit_app');
});
