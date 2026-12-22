import { stored } from '../ui/stored';

/**
 * Whether the setup was finished or skipped on this device. Until then the
 * home page opens it while no provider is connected.
 */
export const [setupLeft, setSetupLeft] = stored('setupLeft', false);
