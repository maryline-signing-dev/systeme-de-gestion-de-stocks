import assert from "node:assert/strict";
import { test } from "node:test";
import type { ConsultationConfig, ConsultationParams } from "./consultation.types";
import { buildOrderBy, buildWhereClause, groupResults } from "./consultation.utils";

const config: ConsultationConfig = {
  searchableFields: ["name", "product.designation"],
  sortableFields: ["name", "createdAt"],
  filterableFields: ["active", "roleId", "createdAt"],
  groupableFields: ["active", "product.designation"],
  defaultSortBy: "name",
  stableSortBy: ["id"],
  filterExpressions: { roleId: value => typeof value === "string" ? { roles: { some: { id: value } } } : undefined },
};

const params: ConsultationParams = { page: 1, limit: 20, sortOrder: "asc" };

test("consultation builds allowlisted scalar, relation and custom filters", () => {
  assert.deepEqual(buildWhereClause({ ...params, search: "soap", filters: { active: "false", roleId: "role-1", ignored: "x" } }, config), {
    AND: [
      { OR: [{ name: { contains: "soap" } }, { product: { designation: { contains: "soap" } } }] },
      { active: false },
      { roles: { some: { id: "role-1" } } },
    ],
  });
});

test("consultation uses entity allowlists and stable tie-breakers", () => {
  assert.deepEqual(buildOrderBy({ ...params, sortBy: "untrustedField", sortOrder: "desc" }, config), [
    { name: "desc" }, { id: "asc" },
  ]);
});

test("consultation groups nested entity fields in the selected page", () => {
  assert.deepEqual(groupResults([{ product: { designation: "A" } }, { product: { designation: "A" } }, { product: { designation: "B" } }], "product.designation"), [
    { group: "A", count: 2, data: [{ product: { designation: "A" } }, { product: { designation: "A" } }] },
    { group: "B", count: 1, data: [{ product: { designation: "B" } }] },
  ]);
});
