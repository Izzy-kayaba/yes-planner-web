// Purpose: implements tests/api/pagination.test.mjs for the Yes Planner web application.
import assert from "node:assert/strict";
import test from "node:test";
import { ADMIN_TABLE_PAGE_SIZE, paginatedResult, parsePagination } from "../../lib/api/pagination.ts";

test("uses the shared first-page defaults", () => {
  assert.deepEqual(parsePagination(new URLSearchParams()), {
    page: 1,
    pageSize: 25,
    skip: 0,
  });
});

test("parses page and pageSize and calculates the database offset", () => {
  assert.deepEqual(parsePagination(new URLSearchParams("page=3&pageSize=20")), {
    page: 3,
    pageSize: 20,
    skip: 40,
  });
});

test("rejects invalid, unsafe, and over-limit pagination values", () => {
  for (const query of [
    "page=0",
    "page=-1",
    "page=1.5",
    "page=1e100",
    "pageSize=0",
    "pageSize=101",
    "page=9007199254740991&pageSize=100",
  ]) {
    assert.equal(parsePagination(new URLSearchParams(query)), null, query);
  }
});

test("returns stable metadata for empty and final pages", () => {
  assert.deepEqual(paginatedResult([], 1, 25, 0), {
    items: [],
    pagination: {
      page: 1,
      pageSize: 25,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  });
  assert.deepEqual(paginatedResult(["last"], 3, 2, 5).pagination, {
    page: 3,
    pageSize: 2,
    totalItems: 5,
    totalPages: 3,
    hasNextPage: false,
    hasPreviousPage: true,
  });
});

test("offers no page navigation for an empty collection requested on a later page", () => {
  assert.deepEqual(paginatedResult([], 4, 25, 0), {
    items: [],
    pagination: {
      page: 4,
      pageSize: 25,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  });
});

test("admin tables default to ten rows with consistent offsets", () => {
  assert.deepEqual(parsePagination(new URLSearchParams("page=2"), ADMIN_TABLE_PAGE_SIZE), {
    page: 2,
    pageSize: 10,
    skip: 10,
  });
  const result = paginatedResult(["last item"], 3, ADMIN_TABLE_PAGE_SIZE, 21);
  assert.equal(result.pagination.totalPages, 3);
  assert.equal(result.pagination.hasNextPage, false);
  assert.equal(result.pagination.hasPreviousPage, true);
});
