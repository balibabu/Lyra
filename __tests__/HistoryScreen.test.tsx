import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Alert } from 'react-native';

import { HistoryScreen } from '../src/screens/HistoryScreen';
import { THEMES } from '../src/theme';
import type { HistoryEntry, SongMatch } from '../src/types';

jest.spyOn(Alert, 'alert').mockImplementation(() => {});

const renderers: ReactTestRenderer.ReactTestRenderer[] = [];
const HOST_TEXT = 'Text' as unknown as React.ElementType;

const render = (element: React.ReactElement) => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(element);
  });
  renderers.push(renderer);
  return renderer.root;
};

afterEach(() => {
  ReactTestRenderer.act(() => {
    renderers.splice(0).forEach(renderer => renderer.unmount());
  });
  jest.mocked(Alert.alert).mockReset();
});

const texts = (root: ReactTestRenderer.ReactTestInstance) =>
  root
    .findAll(node => node.type === HOST_TEXT)
    .map(node => node.props.children)
    .flat()
    .join(' | ');

const song = (title: string): SongMatch => ({
  ableToFind: true,
  confidence: 90,
  heardLyrics: '',
  language: 'English',
  song: {
    title,
    artist: 'Someone',
    album: '',
    year: 0,
    genre: '',
    confidence: 90,
  },
  alternatives: [],
  model: 'gemini-3.5-flash-lite',
});

const entry = (title: string, at: number): HistoryEntry => ({
  match: song(title),
  at,
});

const props = {
  theme: THEMES.light,
  mode: 'auto' as const,
  keySource: 'custom' as const,
  onModeChange: jest.fn(),
  onKeyPress: jest.fn(),
  onBack: jest.fn(),
  onOpen: jest.fn(),
  onClear: jest.fn(),
  onRecord: jest.fn(),
};

test('lists songs in order with their relative time', () => {
  const now = Date.now();
  const root = render(
    <HistoryScreen
      {...props}
      history={[entry('Second', now - 60_000), entry('First', now - 3_600_000)]}
    />,
  );
  const text = texts(root);
  expect(text).toContain('Recently found');
  expect(text).toContain('2 songs');
  expect(text.indexOf('Second')).toBeLessThan(text.indexOf('First'));
  expect(text).toContain('1 min ago');
  expect(text).toContain('1 h ago');
});

test('opens a song when its row is tapped', () => {
  const onOpen = jest.fn();
  const root = render(
    <HistoryScreen {...props} onOpen={onOpen} history={[entry('First', 1)]} />,
  );
  const row = root.findByProps({
    accessibilityLabel: 'First by Someone',
  });
  ReactTestRenderer.act(() => {
    row.props.onPress();
  });
  expect(onOpen).toHaveBeenCalledWith(
    expect.objectContaining({
      song: expect.objectContaining({ title: 'First' }),
    }),
  );
});

test('asks before clearing', () => {
  const onClear = jest.fn();
  const root = render(
    <HistoryScreen
      {...props}
      onClear={onClear}
      history={[entry('First', 1)]}
    />,
  );
  const clear = root.findByProps({ accessibilityLabel: 'Clear' });
  ReactTestRenderer.act(() => {
    clear.props.onPress();
  });
  expect(Alert.alert).toHaveBeenCalledTimes(1);
  expect(onClear).not.toHaveBeenCalled();

  const buttons = jest.mocked(Alert.alert).mock.calls[0][2] ?? [];
  ReactTestRenderer.act(() => {
    buttons[1]?.onPress?.();
  });
  expect(onClear).toHaveBeenCalled();
});

test('shows an empty state that starts listening', () => {
  const onRecord = jest.fn();
  const root = render(
    <HistoryScreen {...props} onRecord={onRecord} history={[]} />,
  );
  const text = texts(root);
  expect(text).toContain('Nothing found yet');
  expect(text).not.toContain('Clear');

  const find = root.findByProps({ accessibilityLabel: 'Find a song' });
  ReactTestRenderer.act(() => {
    find.props.onPress();
  });
  expect(onRecord).toHaveBeenCalled();
});
