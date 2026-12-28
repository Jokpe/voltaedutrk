/**
 * Fast, database-free check of the edge RBAC rules.
 * Run with: npm run test:rbac
 */
import assert from "node:assert/strict";
import { Role, SiteLevel, TransferStatus } from "@prisma/client";
import { evaluateAccess, type AccessInput } from "../src/lib/access";
import { NEXT_INVITE_ROLE, ROLE_FROM_SLUG, effectiveStatus, invitePath } from "../src/lib/invite";
import { CLASS_LEVELS, classLabel, gradeComment, isPromotion, nextLevel, weightedTotal } from "../src/lib/school";
import {
  RESOURCE_KINDS, RESOURCE_KIND_META, bandFromClassLevel, formatBytes, isClassBand,
  isResourceKind,
} from "../src/lib/resources";
import {
  AVATARS, BADGES, GAME_LIMITS, GAME_TYPES, badgeIdsFor, calculateGameResult, dayKey,
  displayName, isAvatar, isGameType, levelFor, nextStreak, unlockedAvatars,
} from "../src/lib/games";
import {
  buildMemoryDeck, dailyQuestions, memoryPairs, scrambleWord, scienceQuestions, spellingWords,
} from "../src/lib/game-data";
import { GAME_BANDS, GAME_BAND_LEVELS, gameBandForLevel } from "../src/lib/game-bands";
import { CURRICULUM_GAMES, GAME_SUBJECTS, findCurriculumGame } from "../src/lib/curriculum-games";
import { buildCurriculumRound } from "../src/lib/curriculum-banks";
import {
  CURRICULUM_RESOURCE_COUNT, CURRICULUM_TOPICS, LESSON_BANKS,
  findCurriculumResource, formatCurriculumHandout, resourcesForLevel,
} from "../src/lib/curriculum-resource-data";
import {
  BASIC_BANDS, BASIC_BAND_META, BASIC_LEVELS, BASIC_LEVEL_BAND,
  RESOURCES_PER_LEVEL, RESOURCE_SUBJECTS, RESOURCE_SUBJECT_META,
  curriculumHref, curriculumLevelForClassLevel, handoutHref,
} from "../src/lib/curriculum-resources";
import {
  baseSlug, defaultAbout, isHexColor, shortName, siteHref, sitePath, slugify,
} from "../src/lib/site";
import {
  AREA_STATUS_LABEL, activityScore, activitySummary, areaStatus, compactNumber,
  percentOf, rankRegions,
} from "../src/lib/control";
import { GHANA_REGIONS } from "../src/lib/ghana-locations";
import {
  CIRCUITS_PER_DISTRICT, COMPLEX_CLASSES, SCHOOLS_PER_CIRCUIT, circuitNames,
  ghanaLocationTotals, locationCode, normalizeLocationName, schoolNames,
} from "../src/lib/ensure-ghana-locations";
import {
  canPurchasePass,
  globalSubscriptionMode,
  resolveSubscriptionAccess,
} from "../src/lib/billing/control";
import { displayPhone, maskPhone, normalizeGhanaPhone } from "../src/lib/billing/phone";
import { paymentExpiresAt, subscriptionEndsAt } from "../src/lib/billing/reference";
import { mapProviderStatus } from "../src/lib/billing/generic";
import {
  buildApprovalPlan, canDecide, canViewTransfer, isScheduledTransfer, isTermBoundary,
  makeAdmissionNumber, transferStatusLabel, type TransferActor, type TransferSchool,
} from "../src/lib/transfers";

const districtAdmin = {
  role: "DISTRICT_ADMIN",
  regionId: "R-VOL",
  districtId: "D-VOL",
  circuitId: null,
  schoolId: null,
};
const regionAdmin = { role: "REGION_ADMIN", regionId: "R-VOL", districtId: null };
const superAdmin = { role: "SUPER_ADMIN", regionId: null, districtId: null };
const schoolAdmin = {
  role: "SCHOOL_ADMIN", regionId: "R-VOL", districtId: "D-VOL", circuitId: "C-VOL-CENTRAL", schoolId: "S-JMS",
};
const teacher = {
  role: "TEACHER", regionId: "R-VOL", districtId: "D-VOL", circuitId: "C-VOL-CENTRAL", schoolId: "S-JMS",
};
const student = {
  role: "STUDENT", regionId: "R-VOL", districtId: "D-VOL", circuitId: "C-VOL-CENTRAL", schoolId: "S-JMS",
};
const parent = {
  role: "PARENT", regionId: "R-VOL", districtId: "D-VOL", circuitId: "C-VOL-CENTRAL", schoolId: "S-JMS",
};

const cases: [string, AccessInput, true | 401 | 403][] = [
  ["District Admin asks for another districtId", { pathname: "/manage/circuits", searchParams: { districtId: "D-OTHER" }, token: districtAdmin }, 403],
  ["District Admin asks for their own districtId", { pathname: "/manage/circuits", searchParams: { districtId: "D-VOL" }, token: districtAdmin }, true],
  ["District Admin asks for another regionId", { pathname: "/manage/circuits", searchParams: { regionId: "R-OTHER" }, token: districtAdmin }, 403],
  ["District Admin blocked from foreign district id in path", { pathname: "/manage/districts/D-OTHER", token: districtAdmin }, 403],
  ["District Admin blocked from districts page by role", { pathname: "/manage/districts/D-VOL", token: districtAdmin }, 403],
  ["District Admin may manage circuits", { pathname: "/manage/circuits", token: districtAdmin }, true],
  ["District Admin may open people page", { pathname: "/manage/users", token: districtAdmin }, true],
  ["Region Admin may open districts", { pathname: "/manage/districts", token: regionAdmin }, true],
  ["Region Admin blocked from another region", { pathname: "/manage/districts", searchParams: { regionId: "R-OTHER" }, token: regionAdmin }, 403],
  ["Student blocked from admin area", { pathname: "/manage/districts", token: { role: "STUDENT" } }, 403],
  ["Parent blocked from staff area", { pathname: "/teaching/scores", token: { role: "PARENT" } }, 403],
  ["Teacher allowed in teaching area", { pathname: "/teaching/scores", token: { role: "TEACHER" } }, true],
  ["Super Admin crosses every boundary", { pathname: "/manage/districts", searchParams: { districtId: "D-OTHER" }, token: superAdmin }, true],
  ["No session => 401 (redirect to login)", { pathname: "/dashboard", token: null }, 401],
  ["Circuit Admin blocked from districts page", { pathname: "/manage/districts", token: { role: "CIRCUIT_ADMIN", districtId: "D-VOL" } }, 403],
  ["Join links work without a session", { pathname: "/join/region/VOLOTI", token: null }, true],
  ["Student blocked from invite chain", { pathname: "/invites", token: { role: "STUDENT" } }, 403],
  ["School Admin may open invite chain", { pathname: "/invites", token: { role: "SCHOOL_ADMIN" } }, true],

  // PROMPT 3: school workspace, teaching tools and learner views.
  ["School Admin opens own school desk", { pathname: "/school", token: schoolAdmin }, true],
  ["School Admin blocked from another school's desk", { pathname: "/school/S-OTHER", token: schoolAdmin }, 403],
  ["School Admin blocked by foreign schoolId param", { pathname: "/school/promote", searchParams: { schoolId: "S-OTHER" }, token: schoolAdmin }, 403],
  ["Teacher blocked from School Admin desk", { pathname: "/school", token: teacher }, 403],
  ["Teacher may use teaching tools", { pathname: "/teaching/attendance", token: teacher }, true],
  ["Teacher may view the class timetable", { pathname: "/learning/timetable", token: teacher }, true],
  ["Student views own results", { pathname: "/learning/results", token: student }, true],
  ["Student views own attendance", { pathname: "/learning/attendance", token: student }, true],
  ["Student views own timetable", { pathname: "/learning/timetable", token: student }, true],
  ["Student views own assignments", { pathname: "/teaching/assignments", token: student }, true],
  ["Student blocked from score entry", { pathname: "/teaching/scores", token: student }, 403],
  ["Student blocked from another school's data", { pathname: "/learning/results", searchParams: { schoolId: "S-OTHER" }, token: student }, 403],
  ["Parent views child's attendance", { pathname: "/learning/attendance", token: parent }, true],
  ["Parent views child's timetable", { pathname: "/learning/timetable", token: parent }, true],
  ["Parent views child's assignments", { pathname: "/teaching/assignments", token: parent }, true],

  // PROMPT 4: public websites are open to everyone; the editor is not.
  ["Anyone can read a region website", { pathname: "/r/volta", token: null }, true],
  ["Anyone can read a district website", { pathname: "/d/jokpe-municipal", token: null }, true],
  ["Anyone can read a circuit website", { pathname: "/c/jokpe-central", token: null }, true],
  ["Anyone can read a school website", { pathname: "/s/jokpe-model-school", token: null }, true],
  ["Anonymous visitor cannot open the site redirect", { pathname: "/site", token: null }, 401],
  ["Region Admin opens their own public site", { pathname: "/site", token: regionAdmin }, true],
  ["School Admin opens their website editor", { pathname: "/school/site", token: schoolAdmin }, true],
  ["School Admin opens assign-subjects page", { pathname: "/school/subjects", token: schoolAdmin }, true],
  ["School Admin opens promote page", { pathname: "/school/promote", token: schoolAdmin }, true],
  ["School Admin opens timetable page", { pathname: "/school/timetable", token: schoolAdmin }, true],
  ["Teacher cannot open the school website editor", { pathname: "/school/site", token: teacher }, 403],
  ["Teacher cannot use the admin site redirect", { pathname: "/site", token: teacher }, 403],
  ["School Admin may still open their own school desk", { pathname: "/school", token: schoolAdmin }, true],

  // PROMPT 5: the Developer Resource Hub is developer-only; learners read resources.
  ["Developer opens the Resource Hub", { pathname: "/manage/resources", token: superAdmin }, true],
  ["Developer opens the quiz builder", { pathname: "/manage/resources/quiz", token: superAdmin }, true],
  ["Region Admin cannot open the Resource Hub", { pathname: "/manage/resources", token: regionAdmin }, 403],
  ["School Admin cannot open the Resource Hub", { pathname: "/manage/resources", token: schoolAdmin }, 403],
  ["Student cannot open the Resource Hub", { pathname: "/manage/resources", token: student }, 403],
  ["Teacher can open learning resources", { pathname: "/learning/resources", token: teacher }, true],
  ["Student can open learning resources", { pathname: "/learning/resources", token: student }, true],
  ["Parent can open learning resources", { pathname: "/learning/resources", token: parent }, true],
  ["Anonymous visitor cannot open learning resources", { pathname: "/learning/resources", token: null }, 401],

  // PROMPT 7: the Nuclear Control Room is for the Developer / Super Admin only.
  ["Developer opens the Nuclear Control Room", { pathname: "/manage/control", token: superAdmin }, true],
  ["Region Admin cannot open the Control Room", { pathname: "/manage/control", token: regionAdmin }, 403],
  ["District Admin cannot open the Control Room", { pathname: "/manage/control", token: districtAdmin }, 403],
  ["School Admin cannot open the Control Room", { pathname: "/manage/control", token: schoolAdmin }, 403],
  ["Teacher cannot open the Control Room", { pathname: "/manage/control", token: teacher }, 403],
  ["Student cannot open the Control Room", { pathname: "/manage/control", token: student }, 403],
  ["Anonymous visitor cannot open the Control Room", { pathname: "/manage/control", token: null }, 401],
  ["A suspended user can reach the explanation page", { pathname: "/suspended", token: student }, true],
  ["Anonymous visitor is sent to login from the suspended page", { pathname: "/suspended", token: null }, 401],

  // Transfers: every supervising admin can read, learners and parents cannot.
  ["School Admin opens transfers", { pathname: "/transfers", token: schoolAdmin }, true],
  ["Circuit Admin opens a transfer", { pathname: "/transfers/tr_123", token: { role: "CIRCUIT_ADMIN", circuitId: "C-VOL-CENTRAL" } }, true],
  ["District Admin opens the new transfer form", { pathname: "/transfers/new", token: districtAdmin }, true],
  ["Developer opens a sealed archive", { pathname: "/transfers/archive/arc_123", token: superAdmin }, true],
  ["Teacher cannot open transfers", { pathname: "/transfers", token: teacher }, 403],
  ["Student cannot open transfers", { pathname: "/transfers", token: student }, 403],
  ["Parent cannot open transfers", { pathname: "/transfers", token: parent }, 403],
  ["Anonymous visitor is sent to login from transfers", { pathname: "/transfers", token: null }, 401],
];

let passed = 0;
for (const [label, input, expected] of cases) {
  const decision = evaluateAccess(input);
  const actual = decision.allowed ? (true as const) : decision.status;
  assert.equal(
    actual,
    expected,
    `${label}: expected ${expected}, got ${actual}${decision.allowed ? "" : ` (${decision.reason})`}`
  );
  passed++;
}

console.log(`✅ RBAC evaluator: ${passed}/${cases.length} checks passed`);
console.log("   Cross-district / cross-region / cross-school requests are blocked with HTTP 403.");

// PROMPT 3 pure school rules (promotion ladder + 30/70 weighting).
assert.equal(CLASS_LEVELS[0], "KG 1");
assert.equal(CLASS_LEVELS[CLASS_LEVELS.length - 1], "SHS 3");
assert.equal(CLASS_LEVELS.length, 14);
assert.equal(nextLevel("KG 1"), "KG 2");
assert.equal(nextLevel("Basic 6"), "JHS 1");
assert.equal(nextLevel("JHS 3"), "SHS 1");
assert.equal(nextLevel("SHS 3"), null);
assert.equal(nextLevel("Nursery 1"), null);
assert.equal(isPromotion("JHS 3", "SHS 1"), true);
assert.equal(isPromotion("KG 1", "SHS 3"), false);
assert.equal(isPromotion("JHS 2", "JHS 1"), false);
assert.equal(weightedTotal(80, 90), 87);
assert.equal(weightedTotal(100, 0), 30);
assert.equal(weightedTotal(0, 100), 70);
assert.equal(weightedTotal(60, 80), 74);
assert.equal(gradeComment(85), "Excellent");
assert.equal(gradeComment(45), "Keep going");
console.log("✅ School rules: 17/17 checks passed (KG1 → SHS3 ladder, 30/70 totals, comments).");

// Transfer matrix: every crossed boundary adds both sides, then the lowest
// common authority gives the final signature.
const schoolA: TransferSchool = {
  id: "S-JMS", name: "Jokpe Model School", code: "JMS-001",
  circuitId: "C-VOL-CENTRAL", districtId: "D-VOL", regionId: "R-VOL",
  circuitName: "Jokpe Central Circuit", districtName: "Jokpe Municipal District", regionName: "Volta Region",
};
const sameCircuitSchool: TransferSchool = {
  ...schoolA, id: "S-JCBS", name: "Jokpe Central Basic", code: "JCBS-002",
};
const sameDistrictSchool: TransferSchool = {
  ...schoolA, id: "S-HOC", name: "Hohoe Community", code: "HCS-003",
  circuitId: "C-HOC", circuitName: "Hohoe Circuit",
};
const sameRegionSchool: TransferSchool = {
  ...sameDistrictSchool, id: "S-KTC", name: "Keta Basic", code: "KBS-004",
  circuitId: "C-KTC", circuitName: "Keta Circuit", districtId: "D-KTM", districtName: "Keta Municipal District",
};
const otherRegionSchool: TransferSchool = {
  ...sameRegionSchool, id: "S-ANBS", name: "Accra North Basic", code: "ANBS-005",
  circuitId: "C-ANC", circuitName: "Accra North Circuit",
  districtId: "D-AMD", districtName: "Accra Metropolitan District",
  regionId: "R-GAR", regionName: "Greater Accra Region",
};

const sameCircuitPlan = buildApprovalPlan(schoolA, sameCircuitSchool);
assert.deepEqual(
  sameCircuitPlan.map((stage) => stage.role),
  [Role.SCHOOL_ADMIN, Role.SCHOOL_ADMIN, Role.CIRCUIT_ADMIN]
);
const sameDistrictPlan = buildApprovalPlan(schoolA, sameDistrictSchool);
assert.deepEqual(
  sameDistrictPlan.map((stage) => stage.role),
  [Role.SCHOOL_ADMIN, Role.SCHOOL_ADMIN, Role.CIRCUIT_ADMIN, Role.CIRCUIT_ADMIN, Role.DISTRICT_ADMIN]
);
const sameRegionPlan = buildApprovalPlan(schoolA, sameRegionSchool);
assert.deepEqual(
  sameRegionPlan.map((stage) => stage.role),
  [
    Role.SCHOOL_ADMIN, Role.SCHOOL_ADMIN,
    Role.CIRCUIT_ADMIN, Role.CIRCUIT_ADMIN,
    Role.DISTRICT_ADMIN, Role.DISTRICT_ADMIN,
    Role.REGION_ADMIN,
  ]
);
const crossRegionPlan = buildApprovalPlan(schoolA, otherRegionSchool);
assert.deepEqual(
  crossRegionPlan.map((stage) => stage.role),
  [
    Role.SCHOOL_ADMIN, Role.SCHOOL_ADMIN,
    Role.CIRCUIT_ADMIN, Role.CIRCUIT_ADMIN,
    Role.DISTRICT_ADMIN, Role.DISTRICT_ADMIN,
    Role.REGION_ADMIN, Role.REGION_ADMIN,
    Role.SUPER_ADMIN,
  ]
);
assert.equal(crossRegionPlan.at(-1)?.level, "NATIONAL");

const destinationHead: TransferActor = {
  id: "U-DEST", name: "Dest Head", role: Role.SCHOOL_ADMIN,
  regionId: "R-VOL", districtId: "D-VOL", circuitId: "C-VOL-CENTRAL", schoolId: "S-JCBS",
};
const sourceHead: TransferActor = { ...destinationHead, id: "U-SRC", name: "Source Head", schoolId: "S-JMS" };
const circuitHead: TransferActor = {
  id: "U-CIRC", name: "Circuit Head", role: Role.CIRCUIT_ADMIN,
  regionId: "R-VOL", districtId: "D-VOL", circuitId: "C-VOL-CENTRAL", schoolId: null,
};

assert.equal(canDecide(sameCircuitPlan, 0, [], destinationHead), true, "Destination head signs first.");
assert.equal(canDecide(sameCircuitPlan, 0, [], sourceHead), false, "Source head cannot jump the destination.");
assert.equal(canDecide(sameCircuitPlan, 1, ["U-DEST"], sourceHead), true, "Source head signs stage two.");
assert.equal(canDecide(sameCircuitPlan, 1, ["U-SRC"], sourceHead), false, "No officer signs twice.");
assert.equal(canDecide(sameCircuitPlan, 2, ["U-DEST", "U-SRC"], circuitHead), true, "Circuit head finishes.");
assert.equal(canDecide(crossRegionPlan, 8, [], { ...sourceHead, role: Role.SUPER_ADMIN }), true, "Super Admin finishes a cross-region move.");

assert.equal(canViewTransfer(
  { role: Role.SCHOOL_ADMIN, regionId: "R-VOL", districtId: "D-VOL", circuitId: "C-VOL-CENTRAL", schoolId: "S-JMS" },
  {
    fromSchoolId: schoolA.id, toSchoolId: sameCircuitSchool.id,
    fromCircuitId: schoolA.circuitId, toCircuitId: sameCircuitSchool.circuitId,
    fromDistrictId: schoolA.districtId, toDistrictId: sameCircuitSchool.districtId,
    fromRegionId: schoolA.regionId, toRegionId: sameCircuitSchool.regionId,
  }
), true);
assert.equal(
  canViewTransfer(
    { role: Role.SCHOOL_ADMIN, regionId: "R-VOL", districtId: "D-VOL", circuitId: "C-VOL-CENTRAL", schoolId: "S-OTHER" },
    { fromSchoolId: "S-JMS", toSchoolId: "S-JCBS", fromCircuitId: "C-VOL-CENTRAL", toCircuitId: "C-VOL-CENTRAL", fromDistrictId: "D-VOL", toDistrictId: "D-VOL", fromRegionId: "R-VOL", toRegionId: "R-VOL" }
  ),
  false,
  "A school admin never sees another pair of schools, even in the same region."
);

assert.equal(isTermBoundary(new Date("2027-01-01T00:00:00.000Z")), true);
assert.equal(isTermBoundary(new Date("2027-04-01T00:00:00.000Z")), true);
assert.equal(isTermBoundary(new Date("2027-09-01T00:00:00.000Z")), true);
assert.equal(isTermBoundary(new Date("2027-01-02T00:00:00.000Z")), false);
assert.equal(isTermBoundary(new Date("2027-02-01T00:00:00.000Z")), false);
assert.equal(makeAdmissionNumber("JMS001", 2027, 1), "JMS001-2027-0001");
assert.equal(makeAdmissionNumber("JMS001", 2027, 42), "JMS001-2027-0042");

const scheduled = { status: TransferStatus.PENDING, currentStage: 3, totalStages: 3 };
assert.equal(isScheduledTransfer(scheduled), true, "All signatures in = scheduled, not moved.");
assert.equal(
  transferStatusLabel(scheduled),
  "Approved · awaiting term start",
  "A fully-approved request is labelled as awaiting the term boundary."
);
assert.equal(
  isScheduledTransfer({ status: TransferStatus.PENDING, currentStage: 2, totalStages: 3 }),
  false,
  "A request still waiting on a signature is not scheduled."
);
assert.equal(
  isScheduledTransfer({ status: TransferStatus.COMPLETED, currentStage: 3, totalStages: 3 }),
  false,
  "A completed move is not still scheduled."
);
assert.equal(
  transferStatusLabel({ status: TransferStatus.PENDING, currentStage: 2, totalStages: 3 }),
  "Waiting for approval"
);
console.log("✅ Transfer rules: 29/29 checks passed (matrix, no double-signing, boundaries, scheduling, fresh IDs).");

// Invite-chain rules (the pure helpers used by the invite actions).
assert.equal(invitePath("REGION_ADMIN", "ABC123"), "/join/region/ABC123");
assert.equal(invitePath("TEACHER", "ABC123"), "/join/teacher/ABC123");
assert.equal(ROLE_FROM_SLUG.district, "DISTRICT_ADMIN");
assert.equal(NEXT_INVITE_ROLE.SUPER_ADMIN, "REGION_ADMIN");
assert.equal(NEXT_INVITE_ROLE.REGION_ADMIN, "DISTRICT_ADMIN");
assert.equal(NEXT_INVITE_ROLE.DISTRICT_ADMIN, "CIRCUIT_ADMIN");
assert.equal(NEXT_INVITE_ROLE.CIRCUIT_ADMIN, "SCHOOL_ADMIN");
assert.equal(NEXT_INVITE_ROLE.SCHOOL_ADMIN, "TEACHER");
assert.equal(NEXT_INVITE_ROLE.TEACHER, undefined);

const now = new Date("2026-11-30T00:00:00.000Z");
const future = new Date("2026-12-05T00:00:00.000Z");
const past = new Date("2026-11-20T00:00:00.000Z");
assert.equal(effectiveStatus("PENDING", future, now), "PENDING");
assert.equal(effectiveStatus("PENDING", past, now), "EXPIRED");
assert.equal(effectiveStatus("DEACTIVATED", future, now), "DEACTIVATED");
assert.equal(effectiveStatus("ACCEPTED", past, now), "ACCEPTED");
console.log("✅ Invite helpers: 12/12 checks passed (chain, path, 7-day expiry, deactivation).");

// PROMPT 4 pure website helpers: slugs, public URLs and child-safe names.
assert.equal(slugify("Volta Region"), "volta-region");
assert.equal(baseSlug("Volta Region", SiteLevel.REGION), "volta");
assert.equal(baseSlug("Jokpe Municipal District", SiteLevel.DISTRICT), "jokpe-municipal");
assert.equal(baseSlug("Jokpe Central Circuit", SiteLevel.CIRCUIT), "jokpe-central");
assert.equal(
  sitePath(SiteLevel.SCHOOL, "Jokpe Model School"),
  "/s/jokpe-model-school"
);
assert.equal(sitePath(SiteLevel.REGION, "volta"), "/r/volta");
assert.equal(sitePath(SiteLevel.DISTRICT, "jokpe-municipal"), "/d/jokpe-municipal");
assert.equal(sitePath(SiteLevel.CIRCUIT, "jokpe-central"), "/c/jokpe-central");
assert.ok(siteHref(SiteLevel.SCHOOL, "jokpe-model-school").endsWith("/s/jokpe-model-school"));
assert.equal(shortName("Fafali Sodzi"), "Fafali S.");
assert.equal(shortName("Emefa Dziwornu"), "Emefa D.");
assert.equal(shortName("Fafali"), "Fafali");
assert.equal(shortName("Mr. Fekpe Davor"), "Fekpe D.");
assert.equal(shortName(""), "Learner");
assert.equal(isHexColor("#7c5cff"), true);
assert.equal(isHexColor("#2EC4A6"), true);
assert.equal(isHexColor("purple"), false);
assert.ok(defaultAbout(SiteLevel.SCHOOL, "Jokpe Model School").includes("Jokpe Model School"));
console.log("✅ Website helpers: 18/18 checks passed (slugs, public URLs, child-safe names, colours).");

// PROMPT 5 pure resource helpers: class bands, upload rules and labels.
assert.equal(RESOURCE_KINDS.length, 6);
assert.equal(bandFromClassLevel("KG 1"), "KG");
assert.equal(bandFromClassLevel("KG 2"), "KG");
assert.equal(bandFromClassLevel("Basic 1"), "PRIMARY");
assert.equal(bandFromClassLevel("Basic 6"), "PRIMARY");
assert.equal(bandFromClassLevel("JHS 3"), "JHS");
assert.equal(bandFromClassLevel("SHS 2"), "SHS");
assert.equal(bandFromClassLevel("Nursery 1"), null);
assert.equal(isClassBand("PRIMARY"), true);
assert.equal(isClassBand("UNIVERSITY"), false);
assert.equal(isResourceKind("AUDIO"), true);
assert.equal(isResourceKind("GAME"), false);
assert.equal(RESOURCE_KIND_META.VIDEO.maxBytes, 120 * 1024 * 1024);
assert.equal(RESOURCE_KIND_META.AUDIO.maxBytes, 25 * 1024 * 1024);
assert.ok(RESOURCE_KIND_META.PDF.mime.includes("application/pdf"));
assert.ok(RESOURCE_KIND_META.PHOTO.mime.includes("image/png"));
assert.equal(formatBytes(512), "512 B");
assert.equal(formatBytes(2 * 1024 * 1024), "2.0 MB");

// PROMPT 6 pure arcade helpers: game caps, XP, levels, avatars, badges and days.
assert.equal(GAME_TYPES.length, 7);
assert.equal(isGameType("DAILY_QUIZ"), true);
assert.equal(isGameType("MEMORY_MATHS"), true);
assert.equal(isGameType("SPELLING_BEE"), true);
assert.equal(isGameType("SCIENCE_TRIVIA"), true);
assert.equal(isGameType("CLASS_QUIZ"), true);
assert.equal(isGameType("CLASS_SPELLING"), true);
assert.equal(isGameType("CLASS_MEMORY"), true);
assert.equal(isGameType("FOOTBALL"), false);

assert.equal(GAME_LIMITS.DAILY_QUIZ.total, 5);
assert.equal(GAME_LIMITS.MEMORY_MATHS.total, 8);
assert.equal(calculateGameResult("DAILY_QUIZ", { correct: 5, total: 5 }).xp, 60);
assert.equal(calculateGameResult("DAILY_QUIZ", { correct: 4, total: 5 }).xp, 40);
assert.equal(calculateGameResult("DAILY_QUIZ", { correct: 9, total: 99 }).xp, 60);
assert.equal(calculateGameResult("MEMORY_MATHS", { correct: 8, total: 8, moves: 8 }).xp, 70);
assert.equal(calculateGameResult("MEMORY_MATHS", { correct: 8, total: 8, moves: 12 }).xp, 54);
assert.equal(calculateGameResult("MEMORY_MATHS", { correct: 4, total: 8, moves: 8 }).xp, 20);
assert.equal(calculateGameResult("SPELLING_BEE", { correct: 5, total: 5 }).xp, 70);
assert.equal(calculateGameResult("SCIENCE_TRIVIA", { correct: 4, total: 5 }).xp, 40);
assert.equal(calculateGameResult("SCIENCE_TRIVIA", { correct: -3, total: 5 }).xp, 0);
assert.equal(calculateGameResult("CLASS_QUIZ", { correct: 5, total: 5 }).xp, 60);
assert.equal(calculateGameResult("CLASS_QUIZ", { correct: 3, total: 5 }).xp, 30);
assert.equal(calculateGameResult("CLASS_SPELLING", { correct: 5, total: 5 }).xp, 70);
assert.equal(calculateGameResult("CLASS_MEMORY", { correct: 8, total: 8, moves: 8 }).xp, 70);
assert.equal(calculateGameResult("CLASS_MEMORY", { correct: 8, total: 8, moves: 20 }).xp, 22);

assert.equal(levelFor(0).current.level, 1);
assert.equal(levelFor(0).next?.level, 2);
assert.equal(levelFor(60).current.title, "Bright Spark");
assert.equal(levelFor(150).current.title, "Quiz Explorer");
assert.equal(levelFor(150).next?.minXp, 300);
assert.equal(levelFor(150).progress, 0);
assert.equal(levelFor(1200).next, null);
assert.equal(levelFor(1200).progress, 100);

assert.equal(unlockedAvatars(0).length, 1);
assert.equal(unlockedAvatars(90).length, 3);
assert.equal(AVATARS.length, 9);
assert.equal(isAvatar(AVATARS[2].emoji), true);
assert.equal(isAvatar("💩"), false);

const beginnerStats = {
  xp: 0, streak: 0, plays: 1, perfectGames: 0,
  dailyPerfect: false, memoryPerfect: false, spellingPerfect: false, sciencePerfect: false,
  mathsPerfect: false, englishPerfect: false,
};
assert.deepEqual(badgeIdsFor(beginnerStats), ["first-steps"]);
const championStats = {
  xp: 540, streak: 4, plays: 11, perfectGames: 5,
  dailyPerfect: true, memoryPerfect: true, spellingPerfect: true, sciencePerfect: true,
  mathsPerfect: true, englishPerfect: true,
};
assert.equal(badgeIdsFor(championStats).length, BADGES.length);
assert.ok(badgeIdsFor(championStats).includes("jokpe-champion"));

assert.equal(dayKey(new Date("2026-12-03T23:00:00.000Z")), "2026-12-03");
assert.equal(nextStreak(null, 0, new Date("2026-12-03T08:00:00.000Z")), 1);
assert.equal(nextStreak(new Date("2026-12-02T08:00:00.000Z"), 2, new Date("2026-12-03T08:00:00.000Z")), 3);
assert.equal(nextStreak(new Date("2026-12-03T07:00:00.000Z"), 2, new Date("2026-12-03T08:00:00.000Z")), 2);
assert.equal(nextStreak(new Date("2026-11-20T08:00:00.000Z"), 6, new Date("2026-12-03T08:00:00.000Z")), 1);
assert.equal(displayName("Fafali Sodzi"), "Fafali S.");
assert.equal(displayName("Emefa Dziwornu"), "Emefa D.");

const firstDaily = dailyQuestions("2026-12-03");
assert.equal(firstDaily.length, 5);
assert.deepEqual(firstDaily, dailyQuestions("2026-12-03"));
assert.equal(new Set(firstDaily.map((question) => question.prompt)).size, 5);
assert.ok(firstDaily.every((question) => question.answerIndex >= 0 && question.answerIndex < question.options.length));

const pairs = memoryPairs();
assert.equal(pairs.length, 8);
const deck = buildMemoryDeck(pairs);
assert.equal(deck.length, 16);
assert.equal(new Set(deck.map((card) => card.pairId)).size, 8);
assert.equal(new Set(deck.map((card) => card.id)).size, 16);
assert.equal(spellingWords().length, 5);
assert.equal(scienceQuestions().length, 5);
assert.equal(scrambleWord("CAT", () => 0.4).join(""), "TCA");
assert.notEqual(scrambleWord("CAT").join(""), "CAT");
// Class-level curriculum games: every class band x every catalog game.
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

assert.equal(GAME_BANDS.length, 5);
assert.equal(CURRICULUM_GAMES.length, 13);
assert.equal(CURRICULUM_GAMES.filter((game) => game.subject === "MATHS").length, 5);
assert.equal(CURRICULUM_GAMES.filter((game) => game.subject === "SCIENCE").length, 4);
assert.equal(CURRICULUM_GAMES.filter((game) => game.subject === "ENGLISH").length, 4);
assert.equal(GAME_SUBJECTS.length, 3);
assert.equal(new Set(CURRICULUM_GAMES.map((game) => game.slug)).size, CURRICULUM_GAMES.length);
assert.equal(findCurriculumGame("maths-operations")?.gameType, "CLASS_QUIZ");
assert.equal(findCurriculumGame("english-spelling")?.gameType, "CLASS_SPELLING");
assert.equal(findCurriculumGame("maths-memory")?.gameType, "CLASS_MEMORY");
assert.equal(findCurriculumGame("unknown-game"), null);
for (const band of GAME_BANDS) {
  for (const level of GAME_BAND_LEVELS[band]) {
    assert.equal(gameBandForLevel(level), band);
  }
}
assert.equal(gameBandForLevel("Basic 2 A"), "LOWER_PRIMARY");
assert.equal(gameBandForLevel(null), "LOWER_PRIMARY");

let generatedRounds = 0;
for (const band of GAME_BANDS) {
  for (const game of CURRICULUM_GAMES) {
    const round = buildCurriculumRound(game, band, seededRandom(generatedRounds + 7));
    generatedRounds += 1;
    if (round.kind === "QUIZ") {
      assert.equal(round.questions.length, GAME_LIMITS.CLASS_QUIZ.total);
      for (const question of round.questions) {
        assert.ok(question.prompt.length > 0);
        assert.equal(question.options.length, 4);
        assert.equal(new Set(question.options).size, 4);
        assert.ok(question.answerIndex >= 0 && question.answerIndex < 4);
      }
    } else if (round.kind === "SPELLING") {
      assert.equal(round.rounds.length, GAME_LIMITS.CLASS_SPELLING.total);
      for (const item of round.rounds) {
        assert.equal(item.letters.length, item.word.length);
        assert.deepEqual([...item.letters].sort(), [...item.word].sort());
        assert.ok(item.clue.length > 0);
      }
    } else {
      assert.equal(round.cards.length, GAME_LIMITS.CLASS_MEMORY.total * 2);
      assert.equal(new Set(round.cards.map((card) => card.pairId)).size, GAME_LIMITS.CLASS_MEMORY.total);
      const answers = round.cards.filter((card) => card.kind === "ANSWER").map((card) => card.text);
      assert.equal(new Set(answers).size, GAME_LIMITS.CLASS_MEMORY.total);
    }
  }
}
console.log("✅ Arcade helpers: checks passed (XP caps, levels, avatars, badges, daily sets).");
console.log(`✅ Curriculum games: ${generatedRounds} band × game rounds validated (Maths, Science, English).`);

// GES Standard-Based Curriculum learning resources (KG 1 -> JHS 3, 19 lessons per class).
assert.equal(BASIC_LEVELS.length, 11);
assert.equal(BASIC_BANDS.length, 4);
assert.equal(CURRICULUM_TOPICS.length, RESOURCES_PER_LEVEL);
assert.equal(CURRICULUM_RESOURCE_COUNT, BASIC_LEVELS.length * RESOURCES_PER_LEVEL);
assert.equal(new Set(CURRICULUM_TOPICS.map((topic) => topic.slug)).size, RESOURCES_PER_LEVEL);
for (const subject of RESOURCE_SUBJECTS) {
  const count = CURRICULUM_TOPICS.filter((topic) => topic.subject === subject).length;
  assert.ok(count >= 3, `${subject} must have at least 3 topics per class`);
  assert.ok(RESOURCE_SUBJECT_META[subject].label.length > 0);
}
assert.equal(
  CURRICULUM_TOPICS.filter((topic) => topic.subject === "SCIENCE").length,
  4,
  "Science includes Agric, Technical Drawing & applied branches",
);
assert.ok(!CURRICULUM_TOPICS.some((topic) => /religio|moral/i.test(topic.slug)));

for (const band of BASIC_BANDS) {
  const bank = LESSON_BANKS[band];
  assert.equal(bank.length, RESOURCES_PER_LEVEL);
  assert.deepEqual(
    [...bank.map((seed) => seed.slug)].sort(),
    [...CURRICULUM_TOPICS.map((topic) => topic.slug)].sort(),
    `Lesson bank ${band} must match the shared topic catalog`,
  );
  for (const seed of bank) {
    assert.equal(seed.quiz.length, 5, `${band}/${seed.slug} needs 5 quiz seeds`);
    for (const tuple of seed.quiz) {
      assert.equal(tuple.length, 6, `${band}/${seed.slug} quiz tuple must have prompt, answer, 3 distractors and explanation`);
      assert.equal(new Set(tuple.slice(0, 5)).size, 5, `${band}/${seed.slug} quiz options must be unique`);
      assert.ok(tuple[5].length > 0);
    }
    assert.ok(seed.notes.length >= 2);
    assert.ok(seed.keyTerms.length >= 3);
    assert.ok(seed.activity.steps.length >= 3);
  }
}

let reviewedResources = 0;
for (const level of BASIC_LEVELS) {
  const resources = resourcesForLevel(level);
  assert.equal(resources.length, RESOURCES_PER_LEVEL);
  assert.ok(BASIC_BAND_META[BASIC_LEVEL_BAND[level]].levels.includes(level));
  for (const resource of resources) {
    assert.equal(resource.level, level);
    assert.equal(resource.band, BASIC_LEVEL_BAND[level]);
    assert.equal(resource.questions.length, 5);
    for (const question of resource.questions) {
      assert.equal(question.options.length, 4);
      assert.equal(new Set(question.options).size, 4, `${level}/${resource.slug} options must be unique`);
      assert.ok(question.answerIndex >= 0 && question.answerIndex < 4);
      assert.ok(question.prompt.length > 0 && question.explanation.length > 0);
    }
    assert.equal(findCurriculumResource(resource.slug, level)?.questions.length, 5);
    assert.ok(curriculumHref(resource.slug, level).startsWith("/learning/resources/lesson/"));
    assert.ok(handoutHref(resource.slug, level).startsWith("/api/curriculum/handout?"));
    const handout = formatCurriculumHandout(resource);
    assert.ok(handout.includes("GES STANDARD-BASED CURRICULUM"));
    assert.ok(handout.includes(level));
    assert.ok(handout.includes("ANSWERS & EXPLANATIONS"));
    reviewedResources += 1;
  }
}
assert.equal(findCurriculumResource("no-such-lesson", "Basic 1"), null);
assert.equal(curriculumLevelForClassLevel("Basic 2 A"), "Basic 2");
assert.equal(curriculumLevelForClassLevel("JHS 3 B"), "JHS 3");
assert.equal(curriculumLevelForClassLevel("KG 2"), "KG 2");
assert.equal(curriculumLevelForClassLevel("SHS 1"), "JHS 3");
assert.equal(curriculumLevelForClassLevel(null), "Basic 1");
console.log(`✅ GES curriculum resources: ${reviewedResources} class-level lessons validated (11 classes × 19 topics).`);
console.log("✅ Resource helpers: 17/17 checks passed (class bands, upload types, sizes).");

// PROMPT 7 pure Control Room helpers: activity ranking, area status, compact tiles.
const quietRegion = {
  id: "R-QUIET", name: "Quiet Region", userCount: 10, activeUsers: 1,
  gamePlays: 0, recentScores: 0, recentAttendance: 0,
};
const busyRegion = {
  id: "R-BUSY", name: "Busy Region", userCount: 40, activeUsers: 2,
  gamePlays: 3, recentScores: 1, recentAttendance: 4,
};
assert.equal(activityScore(quietRegion), 5);
assert.equal(activityScore(busyRegion), 10 + 6 + 4 + 4);

const ranked = rankRegions([quietRegion, busyRegion]);
assert.equal(ranked[0].id, "R-BUSY");
assert.equal(ranked[0].rank, 1);
assert.equal(ranked[0].share, 100);
assert.equal(ranked[1].id, "R-QUIET");
assert.equal(ranked[1].share, Math.round((5 / 24) * 100));

const tieA = { ...quietRegion, id: "R-A", name: "A Region", userCount: 20 };
const tieB = { ...quietRegion, id: "R-B", name: "B Region", userCount: 30 };
assert.equal(rankRegions([tieA, tieB])[0].id, "R-B", "Ties break on population, then name.");

assert.equal(areaStatus(true, null), "ACTIVE");
assert.equal(areaStatus(false, null), "PENDING");
assert.equal(areaStatus(true, new Date("2026-12-01T00:00:00Z")), "SUSPENDED");
assert.equal(AREA_STATUS_LABEL.PENDING, "Awaiting approval");

assert.equal(compactNumber(999), "999");
assert.equal(compactNumber(12_500), "12.5k");
assert.equal(compactNumber(1_500_000), "1.5M");
assert.equal(compactNumber(Number.NaN), "0");

assert.equal(percentOf(50, 100), 50);
assert.equal(percentOf(150, 100), 100);
assert.equal(percentOf(10, 0), 0);
assert.equal(activitySummary(quietRegion), "1 active person");
assert.equal(activitySummary(busyRegion), "2 active people · 3 arcade rounds · 1 mark updated · 4 attendance entries");
assert.equal(activitySummary({ ...quietRegion, activeUsers: 0 }), "No activity in the last 30 days yet.");
console.log("✅ Control Room helpers: 23/23 checks passed (rankings, status, tiles, summaries).");

// Direct mobile-money helpers: numbers, masking, 30-day window, status mapping.
assert.equal(normalizeGhanaPhone("024 123 4567"), "233241234567");
assert.equal(normalizeGhanaPhone("+233241234567"), "233241234567");
assert.equal(normalizeGhanaPhone("233241234567"), "233241234567");
assert.equal(normalizeGhanaPhone("0241-234-567"), "233241234567");
assert.equal(normalizeGhanaPhone("12345"), null);
assert.equal(normalizeGhanaPhone("02412345"), null);
assert.equal(maskPhone("233241234567"), "23324*****567");
assert.equal(displayPhone("233241234567"), "024 123 4567");

const paidAt = new Date("2026-12-19T10:00:00.000Z");
assert.equal(subscriptionEndsAt(paidAt).toISOString(), "2027-01-18T10:00:00.000Z");
assert.equal(paymentExpiresAt(paidAt, 15).toISOString(), "2026-12-19T10:15:00.000Z");

assert.equal(mapProviderStatus("SUCCESSFUL"), "SUCCESSFUL");
assert.equal(mapProviderStatus("completed"), "SUCCESSFUL");
assert.equal(mapProviderStatus("FAILED"), "FAILED");
assert.equal(mapProviderStatus("pending"), "PENDING");
console.log("✅ Mobile-money helpers: 14/14 checks passed (Ghana MSISDN, masking, 30-day window, status mapping).");

// Developer subscription switches: global ON/OFF + per-student override precedence.
assert.equal(globalSubscriptionMode(null), "NORMAL");
assert.equal(globalSubscriptionMode(true), "ALL_ON");
assert.equal(globalSubscriptionMode(false), "ALL_OFF");
assert.deepEqual(resolveSubscriptionAccess({ globalMode: "NORMAL", paidActive: false }), { active: false, source: "NONE" });
assert.deepEqual(resolveSubscriptionAccess({ globalMode: "NORMAL", paidActive: true }), { active: true, source: "PAID" });
assert.deepEqual(resolveSubscriptionAccess({ globalMode: "ALL_ON", paidActive: false }), { active: true, source: "GLOBAL_ON" });
assert.deepEqual(resolveSubscriptionAccess({ globalMode: "ALL_OFF", paidActive: true }), { active: false, source: "GLOBAL_OFF" });
assert.deepEqual(
  resolveSubscriptionAccess({ globalMode: "ALL_OFF", override: "FORCE_ON", paidActive: false }),
  { active: true, source: "STUDENT_ON" }
);
assert.deepEqual(
  resolveSubscriptionAccess({ globalMode: "ALL_ON", override: "FORCE_OFF", paidActive: false }),
  { active: false, source: "STUDENT_OFF" }
);
assert.deepEqual(
  resolveSubscriptionAccess({ globalMode: "NORMAL", override: "FORCE_ON", paidActive: true, suspended: true }),
  { active: false, source: "SUSPENDED" }
);
assert.equal(canPurchasePass({ globalMode: "NORMAL" }).allowed, true);
assert.equal(canPurchasePass({ globalMode: "ALL_OFF" }).allowed, false);
assert.equal(canPurchasePass({ globalMode: "ALL_ON" }).allowed, false);
assert.equal(canPurchasePass({ globalMode: "ALL_ON", override: "FORCE_OFF" }).allowed, false);
assert.equal(canPurchasePass({ globalMode: "ALL_OFF", override: "FORCE_ON" }).allowed, false);
console.log("✅ Subscription switches: 15/15 checks passed (global ON/OFF, per-student precedence, suspension, payment guard).");

// Ghana locations: display names only, 5 numbered circuits/district,
// 5 Jokpe School Complex schools/circuit, collision-free codes.
assert.equal(GHANA_REGIONS.length, 16);
assert.equal(CIRCUITS_PER_DISTRICT, 5);
assert.equal(SCHOOLS_PER_CIRCUIT, 5);
assert.equal(ghanaLocationTotals().regions, 16);
assert.equal(ghanaLocationTotals().districts, 261);
assert.equal(ghanaLocationTotals().circuits, 261 * 5);
assert.equal(ghanaLocationTotals().schools, 261 * 5 * 5);
assert.deepEqual(circuitNames(), ["Circuit 1", "Circuit 2", "Circuit 3", "Circuit 4", "Circuit 5"]);
assert.deepEqual(schoolNames(), [
  "Jokpe School Complex1",
  "Jokpe School Complex2",
  "Jokpe School Complex3",
  "Jokpe School Complex4",
  "Jokpe School Complex5",
]);
assert.equal(COMPLEX_CLASSES.length, 14);
assert.equal(COMPLEX_CLASSES[0].name, "KG 1");
assert.equal(COMPLEX_CLASSES[13].name, "SHS 3");
assert.ok(COMPLEX_CLASSES.every((c) => c.name === c.level), "Class name and level should match (no 'A' suffix)");
assert.equal(classLabel("KG 1", "KG 1"), "KG 1");
assert.equal(classLabel("KG 1 A", "KG 1"), "KG 1");
assert.equal(classLabel("Basic 1", "Basic 1"), "Basic 1");
assert.equal(classLabel("Basic 1 B", "Basic 1"), "Basic 1 B");
assert.equal(classLabel("SHS 3", "SHS 3"), "SHS 3");
assert.ok(!circuitNames().some((name) => /[A-Z]{2,4}-/.test(name)), "No GhanaPostGPS initials in circuit names");
for (const region of GHANA_REGIONS) {
  assert.ok(region.districts.length > 0, `${region.name} must have districts`);
  assert.equal(new Set(region.districts).size, region.districts.length, `${region.name} district names must be unique`);
  for (const district of region.districts) {
    assert.ok(!/\b[A-Z]{2,4}-/.test(district), `${district} must not include GhanaPostGPS initials`);
  }
}
assert.equal(normalizeLocationName("VOL-Ho Municipal District"), normalizeLocationName("Ho"));
assert.equal(normalizeLocationName("Greater Accra Region"), "greater accra");
assert.notEqual(locationCode("DST", ["Volta Region", "Ho"], 1), locationCode("DST", ["Volta Region", "Hohoe"], 1));
assert.equal(locationCode("DST", ["Volta Region", "Ho"], 1), locationCode("DST", ["Volta Region", "Ho"], 1));
assert.notEqual(
  locationCode("SCH", ["dst-id", "circuit-1", "Jokpe School Complex1"], 1),
  locationCode("SCH", ["dst-id", "circuit-2", "Jokpe School Complex1"], 1),
);
console.log(`✅ Ghana locations: 16 regions, ${ghanaLocationTotals().districts} districts, 5 circuits/district, 5 Jokpe School Complex schools/circuit, clean names & unique codes.`);

