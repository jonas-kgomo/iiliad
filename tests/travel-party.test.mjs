import assert from "node:assert/strict";
import test from "node:test";
import { samplePartySize, sampleTravellerNames } from "../lib/travel-party.ts";
import { TRIP_EXAMPLES } from "../lib/trip-examples.ts";

test("the three actual presets each seed their expected headcount and roster", () => {
  const rosters = {
    friends: ["You", "Naledi", "Thabo", "Mia"],
    solo: ["You"],
    family: ["You", "Naledi", "Thabo"],
  };
  assert.equal(TRIP_EXAMPLES.length, 3);
  for (const { id, prompt } of TRIP_EXAMPLES) {
    const size = samplePartySize(prompt);
    assert.equal(size, rosters[id].length);
    assert.deepEqual(sampleTravellerNames(size), rosters[id]);
  }
});

test("editing the example's headcount updates its placeholder roster", () => {
  assert.deepEqual(sampleTravellerNames(samplePartySize("A trip for 3 travellers.")), ["You", "Naledi", "Thabo"]);
  assert.deepEqual(sampleTravellerNames(samplePartySize("A solo trip.")), ["You"]);
});

test("duration and budget are not treated as headcount, and roster size is bounded", () => {
  assert.equal(samplePartySize("Five days in Cape Town with a budget of R30,000."), undefined);
  assert.equal(samplePartySize("A trip for 30000 friends."), undefined);
  assert.deepEqual(sampleTravellerNames(30000), []);
});
