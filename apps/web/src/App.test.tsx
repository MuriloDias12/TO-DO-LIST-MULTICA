import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { App } from './App.js';

describe('App', () => {
  it('mostra o título da aplicação', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'TaskFlow' })).toBeInTheDocument();
  });
});
