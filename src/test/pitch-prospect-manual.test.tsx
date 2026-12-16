import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import PitchProspectFinder from '../components/admin/PitchProspectFinder';
import { searchPlaces } from '../lib/placesSearch';

vi.mock('../lib/placesSearch', () => ({
  searchPlaces: vi.fn(),
  safeBusinessUrl: () => '',
  fetchProspectorPhoto: vi.fn(),
}));

it('starts a pitch from the typed business even when Google denies access', async () => {
  vi.mocked(searchPlaces).mockRejectedValueOnce(new Error('Google Places denied access for Resin OS.'));
  const onChoose = vi.fn();
  render(<PitchProspectFinder onChoose={onChoose} disabled={false} replacingDraft={false} />);
  fireEvent.change(screen.getByLabelText('Business name, type or street'), { target: { value: 'chicos tacos' } });
  fireEvent.change(screen.getByLabelText('City or ZIP'), { target: { value: 'El Paso' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search businesses' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('denied access');
  expect(screen.getByRole('link', { name: 'Open search in Google Maps' }))
    .toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=chicos+tacos%2C+El+Paso');
  fireEvent.click(screen.getByRole('button', { name: 'Enter business manually' }));
  const name = screen.getByLabelText('Business name for your pitch');
  expect(name).toHaveValue('chicos tacos');
  fireEvent.change(name, { target: { value: "Chico's Tacos (Alameda)" } });
  fireEvent.click(screen.getByRole('button', { name: 'Start pitch' }));
  await waitFor(() => expect(onChoose).toHaveBeenCalledWith("Chico's Tacos (Alameda)"));
  expect(searchPlaces).toHaveBeenCalledTimes(1);
});
