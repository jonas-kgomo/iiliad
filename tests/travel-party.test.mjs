import assert from "node:assert/strict";
import test from "node:test";
import { samplePartySize, sampleTravellerNames } from "../lib/travel-party.ts";

test("the four-friend sample includes the current user, not four friends plus the user", () => {
  const size = samplePartySize("Plan a five-day trip to Cape Town for four friends next month.");
  assert.equal(size, 4);
  assert.deepEqual(sampleTravellerNames(size), ["You", "Friend 1", "Friend 2", "Friend 3"]);
});

test("editing the example's headcount updates its placeholder roster", () => {
  assert.deepEqual(sampleTravellerNames(samplePartySize("A trip for 3 travellers.")), ["You", "Friend 1", "Friend 2"]);
  assert.deepEqual(sampleTravellerNames(samplePartySize("A solo trip.")), ["You"]);
});

test("duration and budget are not treated as headcount, and roster size is bounded", () => {
  assert.equal(samplePartySize("Five days in Cape Town with a budget of R30,000."), undefined);
  assert.equal(samplePartySize("A trip for 30000 friends."), undefined);
  assert.deepEqual(sampleTravellerNames(30000), []);
});
