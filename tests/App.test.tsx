import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';

describe('App integration', () => {
  beforeEach(() => {
    localStorage.clear();
    const rawSampleJson = readFileSync(
      resolve(process.cwd(), 'public/user_templates.json'),
      'utf-8'
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        text: async () => rawSampleJson,
      }))
    );
  });

  it('loads user_templates.json, switches templates, edits blocks, syncs HTML/CSS, and exports JSON', async () => {
    render(<App />);

    // 1. Loads initial template from user_templates.json
    await waitFor(() => {
      expect(screen.getAllByText('Monthly Newsletter').length).toBeGreaterThanOrEqual(1);
    });

    // Verify sandboxed iframe preview is present
    const previewFrame = screen.getByTitle('Live Email Preview') as HTMLIFrameElement;
    expect(previewFrame.getAttribute('sandbox')).toBe('');
    expect(previewFrame.getAttribute('srcdoc')).toContain('Your Monthly Updates');

    // 2. Switch template via template selector
    fireEvent.click(screen.getByRole('button', { name: /select template/i }));
    fireEvent.click(screen.getByText('Limited Time Offer'));
    await waitFor(() => {
      expect(
        (screen.getByTitle('Live Email Preview') as HTMLIFrameElement).getAttribute('srcdoc')
      ).toContain('Flash Sale: 50% Off!');
    });

    // 3. Create new template from scratch
    fireEvent.click(screen.getByRole('button', { name: /new template/i }));
    const nameInput = screen.getByPlaceholderText(/spring product launch/i);
    fireEvent.change(nameInput, { target: { value: 'Winter Promo' } });
    fireEvent.click(screen.getByRole('button', { name: /create template/i }));

    await waitFor(() => {
      expect(screen.getAllByText('Winter Promo').length).toBeGreaterThanOrEqual(1);
    });

    // 4. Add a paragraph block from palette, duplicate, and reorder
    fireEvent.click(screen.getByRole('button', { name: /add paragraph block/i }));
    const textArea = screen.getByPlaceholderText(/enter text/i);
    fireEvent.change(textArea, { target: { value: 'Exclusive winter offer copy' } });

    await waitFor(() => {
      expect(
        (screen.getByTitle('Live Email Preview') as HTMLIFrameElement).getAttribute('srcdoc')
      ).toContain('Exclusive winter offer copy');
    });

    // Duplicate the selected block
    const dupButtons = screen.getAllByRole('button', { name: /duplicate block/i });
    fireEvent.click(dupButtons[dupButtons.length - 1]);

    // Undo and redo
    fireEvent.click(screen.getByRole('button', { name: /^undo$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^redo$/i }));

    // 5. Switch to Mobile preview & Variable preview
    fireEvent.click(screen.getByRole('button', { name: /mobile/i }));
    fireEvent.click(screen.getByRole('button', { name: /vars/i }));
    await waitFor(() => {
      expect(
        (screen.getByTitle('Live Email Preview') as HTMLIFrameElement).getAttribute('srcdoc')
      ).toContain('Welcome, Alex!');
    });

    // 6. Switch to HTML / CSS tab
    fireEvent.click(screen.getByRole('tab', { name: /html \/ css/i }));
    expect(screen.getByText(/Synced/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /template css/i }));
    expect(screen.getByText(/Live CSS bound to template\.styles/i)).toBeInTheDocument();

    // 7. Export JSON and verify schema fidelity
    fireEvent.click(screen.getByRole('button', { name: /export json/i }));
    expect(screen.getByText(/Export "Winter Promo"/i)).toBeInTheDocument();
    expect(screen.getByText(/"Exclusive winter offer copy"/)).toBeInTheDocument();
  });

  it('handles malformed pasted JSON gracefully without crashing', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getAllByText('Monthly Newsletter').length).toBeGreaterThanOrEqual(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /paste json/i }));
    const jsonBox = screen.getByPlaceholderText(/"_id": "tpl_\.\.\."/i);
    fireEvent.change(jsonBox, { target: { value: '{ invalid json' } });
    fireEvent.click(screen.getByRole('button', { name: /validate & load json/i }));

    await waitFor(() => {
      expect(screen.getByText(/Invalid JSON input/i)).toBeInTheDocument();
    });
    // Existing template stays intact
    expect(screen.getAllByText('Monthly Newsletter').length).toBeGreaterThanOrEqual(1);
  });
});
