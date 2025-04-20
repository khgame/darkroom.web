import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, gatherYield, gatherInterval, exploreSeconds } from '../src/game/engine.ts';
import { attributePreview } from '../src/game/attribute-preview.ts';
import { packCapacity } from '../src/game/character.ts';
import { SPECIAL } from '../src/game/rpg-content.ts';
test('training preview uses actual world, weather and technology without mutating character or resources', () => {
  const s=createGame(undefined,42);s.weather='fog';s.technologies=['tools'];s.character.attributes.strength=3;
  const before=JSON.stringify(s), p=attributePreview(s,'strength');
  assert.equal(p[0].before,`${gatherYield(s,'wood')}份`);assert.equal(p[1].before,`${packCapacity(s)}重量`);
  assert.equal(JSON.stringify(s),before);
  const next=structuredClone(s);next.character.attributes.strength++;
  assert.equal(p[0].after,`${gatherYield(next,'wood')}份`);assert.equal(p[1].after,`${packCapacity(next)}重量`);
});
test('agility preview preserves real integer timing and world travel modifiers', () => {
  const s=createGame(undefined,7);s.character.attributes.agility=4;
  const p=attributePreview(s,'agility'),next=structuredClone(s);next.character.attributes.agility++;
  assert.equal(p[0].before,`${gatherInterval(s,'wood')}秒`);assert.equal(p[0].after,`${gatherInterval(next,'wood')}秒`);
  assert.equal(p[1].after,`${exploreSeconds(next,'forest')}秒`);
});
test('every ability has a finite, truthful capped preview', () => {
  const s=createGame(undefined,1);
  for(const a of SPECIAL){s.character.attributes[a.id]=10;const p=attributePreview(s,a.id);assert.ok(p.length);assert.ok(p.every(x=>x.before===x.after));}
});
