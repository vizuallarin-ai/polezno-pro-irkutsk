import * as migration_20261127_160900_phase_a_content from './20261127_160900_phase_a_content';

export const migrations = [
  {
    up: migration_20261127_160900_phase_a_content.up,
    down: migration_20261127_160900_phase_a_content.down,
    name: '20261127_160900_phase_a_content'
  },
];
