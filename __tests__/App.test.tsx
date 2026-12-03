/**
 * @format
 */

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import api from '../src/api/client';
import App from '../App';

test('renders correctly', async () => {
  jest.useFakeTimers();
  jest.spyOn(api, 'get').mockResolvedValue({ data: { version: '1.6' } });

  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  await act(async () => {
    jest.runOnlyPendingTimers();
    renderer.unmount();
  });

  jest.restoreAllMocks();
  jest.useRealTimers();
});
