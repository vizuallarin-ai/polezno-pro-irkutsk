import assert from 'node:assert/strict';
import { phaseAFormatStatements, up, down } from '../payload/migrations/20261128_090000_phase_a_excursion_formats';
import { migrations } from '../payload/migrations';

assert.equal(phaseAFormatStatements.length, 4);
for (const enumName of ['enum_excursions_format', 'enum__excursions_v_version_format']) {
  for (const value of ['automobile', 'cycling']) {
    assert.ok(phaseAFormatStatements.includes(
      `ALTER TYPE "public"."${enumName}" ADD VALUE IF NOT EXISTS '${value}';`,
    ));
  }
}
const migration = migrations.find((entry) => entry.name === '20261128_090000_phase_a_excursion_formats');
assert.equal(migration?.up, up);
assert.equal(migration?.down, down);
assert.equal(migrations[0]?.name, '20261127_160900_phase_a_content');
assert.ok(phaseAFormatStatements.every((statement) => !/DROP|DELETE|TRUNCATE|UPDATE/i.test(statement)));
console.log('PHASE_A_FORMAT_MIGRATION_CONTRACT_PASS statements=4 documentAndVersionEnums=true additive=true');
