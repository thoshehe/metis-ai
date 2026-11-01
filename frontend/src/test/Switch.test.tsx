import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Switch } from '../components/metis/ui/Switch';

function StatefulSwitch(props: { defaultChecked?: boolean; disabled?: boolean }) {
  const [checked, setChecked] = useState(props.defaultChecked ?? false);
  return (
    <Switch
      label="Auto-schedule tasks"
      description="Let Metis schedule tasks into open slots"
      checked={checked}
      onChange={setChecked}
      disabled={props.disabled}
    />
  );
}

describe('Switch', () => {
  it('renders with role="switch" and correct initial aria-checked', () => {
    render(<StatefulSwitch defaultChecked={false} />);
    const switchEl = screen.getByRole('switch');
    expect(switchEl).toBeInTheDocument();
    expect(switchEl).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Off')).toBeInTheDocument();
  });

  it('toggles checked state and visible text on pointer click', async () => {
    const user = userEvent.setup();
    render(<StatefulSwitch defaultChecked={false} />);
    const switchEl = screen.getByRole('switch');

    await user.click(switchEl);
    expect(switchEl).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('On')).toBeInTheDocument();

    await user.click(switchEl);
    expect(switchEl).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Off')).toBeInTheDocument();
  });

  it('toggles on Space key press', async () => {
    const user = userEvent.setup();
    render(<StatefulSwitch defaultChecked={false} />);
    const switchEl = screen.getByRole('switch');

    switchEl.focus();
    expect(switchEl).toHaveFocus();

    await user.keyboard(' ');
    expect(switchEl).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('On')).toBeInTheDocument();

    await user.keyboard(' ');
    expect(switchEl).toHaveAttribute('aria-checked', 'false');
  });

  it('toggles on Enter key press', async () => {
    const user = userEvent.setup();
    render(<StatefulSwitch defaultChecked={false} />);
    const switchEl = screen.getByRole('switch');

    switchEl.focus();
    await user.keyboard('{Enter}');
    expect(switchEl).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('On')).toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(switchEl).toHaveAttribute('aria-checked', 'false');
  });

  it('does not toggle when disabled', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <Switch
        label="Disabled switch"
        checked={false}
        onChange={onChange}
        disabled
      />
    );
    const switchEl = screen.getByRole('switch');

    expect(switchEl).toBeDisabled();
    await user.click(switchEl);
    expect(onChange).not.toHaveBeenCalled();

    switchEl.focus();
    await user.keyboard(' ');
    expect(onChange).not.toHaveBeenCalled();
  });
});
