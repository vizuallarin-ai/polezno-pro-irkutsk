import * as migration_20261127_160900_phase_a_content from './20261127_160900_phase_a_content';
import * as migration_20261128_100000_phase_b_passport from './20261128_100000_phase_b_passport';
import * as migration_20261128_110000_phase_b_partner_program_enum from './20261128_110000_phase_b_partner_program_enum';
import * as migration_20261128_090000_phase_a_excursion_formats from './20261128_090000_phase_a_excursion_formats';

export const migrations = [
  {
    up: migration_20261127_160900_phase_a_content.up,
    down: migration_20261127_160900_phase_a_content.down,
    name: '20261127_160900_phase_a_content',
  },
  {
    up: migration_20261128_090000_phase_a_excursion_formats.up,
    down: migration_20261128_090000_phase_a_excursion_formats.down,
    name: '20261128_090000_phase_a_excursion_formats'
  },
  {
    up: migration_20261128_100000_phase_b_passport.up,
    down: migration_20261128_100000_phase_b_passport.down,
    name: '20261128_100000_phase_b_passport',
  },
  {
    up: migration_20261128_110000_phase_b_partner_program_enum.up,
    down: migration_20261128_110000_phase_b_partner_program_enum.down,
    name: '20261128_110000_phase_b_partner_program_enum',
  },
];
