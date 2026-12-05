import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

import { KeySheet } from '../src/KeySheet';
import { THEMES } from '../src/theme';
import { KeyButton } from '../src/ui';

const renderers: ReactTestRenderer.ReactTestRenderer[] = [];
const TEXT_INPUT = 'TextInput' as unknown as React.ElementType;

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
});

const isHost = (
  node: ReactTestRenderer.ReactTestInstance,
  name: string,
): boolean => typeof node.type === 'string' && node.type === name;

const texts = (root: ReactTestRenderer.ReactTestInstance) =>
  root
    .findAll(node => isHost(node, 'Text'))
    .map(node => node.props.children)
    .flat()
    .join(' | ');

const props = {
  theme: THEMES.light,
  bottomInset: 0,
  onSave: jest.fn(),
  onRemove: jest.fn(),
  onClose: jest.fn(),
};

test('key button shows fast for an own key, slow for the default, alert for none', () => {
  const cases = [
    ['custom', 'API key, your own, fast', 'zap'],
    ['bundled', 'API key, default, slow', 'hourglass'],
    ['none', 'API key, not set', 'shield-alert'],
  ] as const;
  for (const [source, label, icon] of cases) {
    const root = render(
      <KeyButton source={source} theme={THEMES.light} onPress={() => {}} />,
    );
    expect(root.findByProps({ accessibilityLabel: label })).toBeTruthy();
    expect(root.findByProps({ name: icon })).toBeTruthy();
  }
});

test('sheet stays hidden until opened', () => {
  const root = render(
    <KeySheet {...props} visible={false} customKey="" source="none" />,
  );
  expect(root.findAll(node => isHost(node, 'TextInput'))).toHaveLength(0);
});

test('sheet explains the status for each key source', async () => {
  const sources = [
    ['custom', 'Your key is active'],
    ['bundled', 'Using the key bundled with this build'],
    ['none', 'No key set. Lyra can’t identify songs without one.'],
  ] as const;
  for (const [source, expected] of sources) {
    const root = render(
      <KeySheet
        {...props}
        visible
        source={source}
        customKey={
          source === 'custom' ? 'AIzaSyA1234567890abcdefghij012345' : ''
        }
      />,
    );
    expect(texts(root)).toContain(expected);
  }
});

test('sheet warns about a suspicious key and keeps the eye toggle', async () => {
  const root = render(
    <KeySheet {...props} visible customKey="" source="none" />,
  );
  const input = root.findByType(TEXT_INPUT);
  await ReactTestRenderer.act(async () => {
    input.props.onChangeText('not-a-key');
  });
  expect(texts(root)).toContain('doesn’t look like a Gemini key');

  const eye = root.findByProps({ accessibilityLabel: 'Show key' });
  await ReactTestRenderer.act(async () => {
    eye.props.onPress();
  });
  expect(root.findByProps({ accessibilityLabel: 'Hide key' })).toBeTruthy();
  expect(root.findByType(TEXT_INPUT).props.secureTextEntry).toBe(false);
});

test('saving an empty key does nothing, saving a key passes it up', async () => {
  const onSave = jest.fn();
  const root = render(
    <KeySheet {...props} onSave={onSave} visible customKey="" source="none" />,
  );
  const save = () => root.findByProps({ accessibilityLabel: 'Save key' });
  expect(save().props.accessibilityState).toEqual({ disabled: true });

  await ReactTestRenderer.act(async () => {
    root
      .findByType(TEXT_INPUT)
      .props.onChangeText('  AIzaSyA1234567890abcdefghij012345 ');
  });
  await ReactTestRenderer.act(async () => {
    save().props.onPress();
  });
  expect(onSave).toHaveBeenCalledWith('AIzaSyA1234567890abcdefghij012345');
});
