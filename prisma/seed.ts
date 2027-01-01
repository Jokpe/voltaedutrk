import {
  AttendanceStatus, ClassBand, GameType, InviteStatus, PrismaClient, ResourceKind, Role, SiteLevel, Term,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { AVATARS, badgeIdsFor, dayKey } from "../src/lib/games";
import { baseSlug, defaultAbout } from "../src/lib/site";

const prisma = new PrismaClient();
const DEMO_PASSWORD = "Volta123!";

// All 16 Ghana regions, plus a proposed region left waiting for approval in the
// Control Room. Volta is prioritised: listed first and holds the main demo school.
const regions: { name: string; code: string; pending?: boolean }[] = [
  { name: "Volta Region", code: "VOL" },
  { name: "Greater Accra Region", code: "GAR" },
  { name: "Ashanti Region", code: "ASH" },
  { name: "Central Region", code: "CEN" },
  { name: "Eastern Region", code: "EAS" },
  { name: "Western Region", code: "WES" },
  { name: "Western North Region", code: "WNR" },
  { name: "Oti Region", code: "OTI" },
  { name: "Northern Region", code: "NOR" },
  { name: "North East Region", code: "NER" },
  { name: "Savannah Region", code: "SAV" },
  { name: "Upper East Region", code: "UER" },
  { name: "Upper West Region", code: "UWR" },
  { name: "Bono Region", code: "BON" },
  { name: "Bono East Region", code: "BOE" },
  { name: "Ahafo Region", code: "AHA" },
  // Awaiting Developer approval in the Control Room (demo only).
  { name: "Savannah Proposed Region", code: "SVP", pending: true },
];

const districts = [
  { name: "Jokpe Municipal District", code: "JMD", region: "VOL" },
  { name: "Hohoe Municipal District", code: "HHM", region: "VOL" },
  { name: "Keta Municipal District", code: "KTM", region: "VOL" },
  { name: "Accra Metropolitan District", code: "AMD", region: "GAR" },
  { name: "Kumasi Metropolitan District", code: "KMD", region: "ASH" },
  { name: "Cape Coast Metropolitan", code: "CCM", region: "CEN" },
  { name: "Tamale Metropolitan District", code: "TMD", region: "NOR" },
];

const circuits = [
  { name: "Jokpe Central Circuit", code: "JCC", district: "JMD" },
  { name: "Hohoe Circuit", code: "HOC", district: "HHM" },
  { name: "Keta Circuit", code: "KTC", district: "KTM" },
  { name: "Accra North Circuit", code: "ANC", district: "AMD" },
  { name: "Kumasi Central Circuit", code: "KCC", district: "KMD" },
  { name: "Cape Coast Circuit", code: "CCC", district: "CCM" },
  { name: "Tamale Central Circuit", code: "TCC", district: "TMD" },
];

const schools = [
  { name: "Jokpe Model School", code: "JMS-001", circuit: "JCC" },
  { name: "Jokpe Central Basic School", code: "JCBS-002", circuit: "JCC" },
  { name: "Hohoe Community School", code: "HCS-003", circuit: "HOC" },
  { name: "Keta Basic School", code: "KBS-004", circuit: "KTC" },
  { name: "Accra North Basic School", code: "ANBS-005", circuit: "ANC" },
  { name: "Kumasi Central Basic School", code: "KCBS-006", circuit: "KCC" },
  { name: "Cape Coast Basic School", code: "CCBS-007", circuit: "CCC" },
  { name: "Tamale Central School", code: "TCBS-008", circuit: "TCC" },
];

const subjects = [
  { name: "English", code: "ENG", emoji: "??" },
  { name: "Mathematics", code: "MTH", emoji: "??" },
  { name: "Science", code: "SCI", emoji: "??" },
  { name: "History", code: "HIS", emoji: "??" },
  { name: "Social Studies", code: "SST", emoji: "??" },
  { name: "Computing", code: "COM", emoji: "??" },
];

// The full Ghana level ladder used for class creation and promotion.
const classes = [
  { name: "KG 1 A", level: "KG 1" },
  { name: "KG 2 A", level: "KG 2" },
  { name: "Basic 1 A", level: "Basic 1" },
  { name: "Basic 2 A", level: "Basic 2" },
  { name: "Basic 3 A", level: "Basic 3" },
  { name: "Basic 4 A", level: "Basic 4" },
  { name: "Basic 5 A", level: "Basic 5" },
  { name: "Basic 6 A", level: "Basic 6" },
  { name: "JHS 1 A", level: "JHS 1" },
  { name: "JHS 2 A", level: "JHS 2" },
  { name: "JHS 3 A", level: "JHS 3" },
  { name: "SHS 1 A", level: "SHS 1" },
  { name: "SHS 2 A", level: "SHS 2" },
  { name: "SHS 3 A", level: "SHS 3" },
];

const weighted = (classwork: number, exam: number) =>
  Math.round((classwork * 0.3 + exam * 0.7) * 10) / 10;

/** Mirrors ensureSiteContent() without importing app-path aliases into the seed. */
async function ensureSeedSite(level: SiteLevel, areaId: string, name: string) {
  const where =
    level === SiteLevel.REGION
      ? { regionId: areaId }
      : level === SiteLevel.DISTRICT
        ? { districtId: areaId }
        : level === SiteLevel.CIRCUIT
          ? { circuitId: areaId }
          : { schoolId: areaId };

  const existing = await prisma.siteContent.findUnique({ where });
  if (existing) {
    // Move the built-in placeholder logo onto the real Jokpe EduTrk artwork,
    // while preserving any custom logo an admin has uploaded.
    const oldDefaults = ["/site/logo-jokpe.svg", "/brand/jokpe-crest.png"];
    if (!existing.logo || oldDefaults.includes(existing.logo)) {
      return prisma.siteContent.update({
        where: { id: existing.id },
        data: { logo: "/brand/jokpe-logo.png" },
      });
    }
    return existing;
  }

  const base = baseSlug(name, level);
  let slug = base;
  let suffix = 1;
  while (await prisma.siteContent.findUnique({ where: { slug }, select: { id: true } })) {
    suffix += 1;
    slug = `${base}-${suffix}`;
  }

  return prisma.siteContent.create({
    data: {
      level,
      ...where,
      slug,
      about: defaultAbout(level, name),
      tagline: level === SiteLevel.SCHOOL ? "Learn Together, Beyond Your School" : `Welcome to ${name}`,
      logo: "/brand/jokpe-logo.png",
      heroPhoto: "",
      headteacherName: "",
      headteacherPhoto: "",
      headteacherMessage: "",
      contactEmail: "",
      contactPhone: "",
      address: "",
    },
  });
}

type UserSeed = {
  name: string;
  email: string;
  role: Role;
  emoji?: string;
  phone?: string;
  regionId?: string;
  districtId?: string;
  circuitId?: string;
  schoolId?: string;
  classId?: string;
};

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error(
      "Demo seeding is disabled in production. Set ALLOW_DEMO_SEED=true only in an isolated test environment."
    );
  }
  console.log("🌱 Seeding Jokpe EduTrk demo data...");
   await prisma.district.deleteMany();
   await prisma.region.deleteMany();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const year = new Date().getUTCFullYear();

  const regionIds: Record<string, string> = {};
  for (const region of regions) {
    const record = await prisma.region.upsert({
      where: { code: region.code },
      update: { name: region.name, approved: region.pending ? false : true },
      create: {
        suspendedAt:null,
        suspendedReason:null,
        name: region.name,
        code: region.code,
        approved: region.pending ? false : true,
      },
    });
    regionIds[region.code] = record.id;
  }

  const districtIds: Record<string, string> = {};
  for (const district of districts) {
    const record = await prisma.district.upsert({
      where: { code: district.code },
      update: { name: district.name, regionId: regionIds[district.region] },
      create: { name: district.name, code: district.code, regionId: regionIds[district.region] },
    });
    districtIds[district.code] = record.id;
  }

  const circuitIds: Record<string, string> = {};
  for (const circuit of circuits) {
    const record = await prisma.circuit.upsert({
      where: { code: circuit.code },
      update: { name: circuit.name, districtId: districtIds[circuit.district] },
      create: { name: circuit.name, code: circuit.code, districtId: districtIds[circuit.district] },
    });
    circuitIds[circuit.code] = record.id;
  }

  const circuitDistrict: Record<string, string> = Object.fromEntries(
    circuits.map((circuit) => [circuit.code, circuit.district])
  );
  const schoolIds: Record<string, string> = {};
  for (const school of schools) {
    const data = {
      name: school.name,
      circuitId: circuitIds[school.circuit],
      districtId: districtIds[circuitDistrict[school.circuit]],
    };
    const record = await prisma.school.upsert({
      where: { code: school.code },
      update: data,
      create: { code: school.code, ...data },
    });
    schoolIds[school.code] = record.id;
  }

  const subjectIds: Record<string, string> = {};
  for (const subject of subjects) {
    const record = await prisma.subject.upsert({
      where: { code: subject.code },
      update: { name: subject.name, emoji: subject.emoji },
      create: subject,
    });
    subjectIds[subject.code] = record.id;
  }

  const mainSchoolId = schoolIds["JMS-001"];
  const classIds: Record<string, string> = {};
  for (const cls of classes) {
    const record = await prisma.schoolClass.upsert({
      where: { schoolId_name: { schoolId: mainSchoolId, name: cls.name } },
      update: { level: cls.level },
      create: { ...cls, schoolId: mainSchoolId },
    });
    classIds[cls.name] = record.id;
  }

  async function upsertUser(data: UserSeed) {
    return prisma.user.upsert({
      where: { email: data.email },
      update: { ...data, passwordHash, active: true },
      create: { ...data, passwordHash },
    });
  }

  const jokpe = {
    regionId: regionIds["VOL"],
    districtId: districtIds["JMD"],
    circuitId: circuitIds["JCC"],
    schoolId: mainSchoolId,
  };

  const admins = await Promise.all([
    upsertUser({
      name: "Fafali Dziwornu",
      email: "super@jokpe-edu.gov.gh",
      role: Role.SUPER_ADMIN,
      emoji: "👑",
    }),
    upsertUser({
      name: "Emefa Agbesi",
      email: "region@jokpe-edu.gov.gh",
      role: Role.REGION_ADMIN,
      emoji: "🌍",
      regionId: jokpe.regionId,
    }),
    upsertUser({
      name: "Dozi Segbedzi",
      email: "district@jokpe-edu.gov.gh",
      role: Role.DISTRICT_ADMIN,
      emoji: "🏙️",
      regionId: jokpe.regionId,
      districtId: jokpe.districtId,
    }),
    upsertUser({
      name: "Viavi Sodzi",
      email: "circuit@jokpe-edu.gov.gh",
      role: Role.CIRCUIT_ADMIN,
      emoji: "🧭",
      regionId: jokpe.regionId,
      districtId: jokpe.districtId,
      circuitId: jokpe.circuitId,
    }),
    upsertUser({
      name: "Mr. Fekpe Davor",
      email: "school@jokpe-edu.gov.gh",
      role: Role.SCHOOL_ADMIN,
      emoji: "🏫",
      ...jokpe,
    }),
    // A second region admin proves that one region can never see another.
    upsertUser({
      name: "Vadem Agbenyega",
      email: "accra-region@jokpe-edu.gov.gh",
      role: Role.REGION_ADMIN,
      emoji: "🌍",
      regionId: regionIds["GAR"],
    }),
  ]);

  const teachers = await Promise.all(
    [
      { name: "Miss Davi Fekpe", email: "teacher1@jokpe-edu.gov.gh", emoji: "👩‍🏫" },
      { name: "Mr. Agbesi Vadem", email: "teacher2@jokpe-edu.gov.gh", emoji: "👨‍🏫" },
      { name: "Mrs. Davor Viavi", email: "teacher3@jokpe-edu.gov.gh", emoji: "👩‍🏫" },
    ].map((teacher) => upsertUser({ ...teacher, role: Role.TEACHER, ...jokpe }))
  );

  const studentSeeds = [
    { name: "Fafali Sodzi", email: "student1@jokpe-edu.gov.gh", emoji: "🧒", className: "Basic 1 A" },
    { name: "Emefa Dziwornu", email: "student2@jokpe-edu.gov.gh", emoji: "👧", className: "Basic 1 A" },
    { name: "Davi Agbenyega", email: "student3@jokpe-edu.gov.gh", emoji: "👦", className: "Basic 2 A" },
    { name: "Viavi Segbedzi", email: "student4@jokpe-edu.gov.gh", emoji: "👧", className: "Basic 2 A" },
    { name: "Fekpe Agbesi", email: "student5@jokpe-edu.gov.gh", emoji: "🧒", className: "JHS 1 A" },
    { name: "Dozi Davor", email: "student6@jokpe-edu.gov.gh", emoji: "👧", className: "JHS 1 A" },
  ];
  const students = await Promise.all(
    studentSeeds.map((student) =>
      upsertUser({
        name: student.name,
        email: student.email,
        emoji: student.emoji,
        role: Role.STUDENT,
        ...jokpe,
        classId: classIds[student.className],
      })
    )
  );

  const parents = await Promise.all([
    upsertUser({
      name: "Mrs. Sodzi Vadem",
      email: "parent1@jokpe-edu.gov.gh",
      role: Role.PARENT,
      emoji: "👩‍👦",
      schoolId: mainSchoolId,
    }),
    upsertUser({
      name: "Mr. Agbenyega Fekpe",
      email: "parent2@jokpe-edu.gov.gh",
      role: Role.PARENT,
      emoji: "👨‍👧",
      schoolId: mainSchoolId,
    }),
  ]);

  for (const [parentIndex, studentIndexes] of [
    [0, [0, 1]],
    [1, [5]],
  ] as const) {
    for (const studentIndex of studentIndexes) {
      await prisma.parentStudent.upsert({
        where: {
          parentId_studentId: {
            parentId: parents[parentIndex].id,
            studentId: students[studentIndex].id,
          },
        },
        update: {},
        create: { parentId: parents[parentIndex].id, studentId: students[studentIndex].id },
      });
    }
  }

  // Learner / teacher profile tables and this year's class enrollments.
  for (let studentIndex = 0; studentIndex < students.length; studentIndex++) {
    const profile = await prisma.student.upsert({
      where: { userId: students[studentIndex].id },
      update: {},
      create: {
        userId: students[studentIndex].id,
        indexNumber: `VOL-${String(studentIndex + 1).padStart(3, "0")}`,
      },
    });
    const classId = classIds[studentSeeds[studentIndex].className];
    await prisma.enrollment.upsert({
      where: { studentId_classId_year: { studentId: profile.id, classId, year } },
      update: { active: true },
      create: { studentId: profile.id, classId, year, active: true },
    });
    const activeRegistration = await prisma.schoolRegistration.findFirst({
      where: { studentUserId: students[studentIndex].id, status: "ACTIVE" },
      select: { id: true },
    });
    if (!activeRegistration) {
      await prisma.schoolRegistration.create({
        data: {
          studentUserId: students[studentIndex].id,
          schoolId: mainSchoolId,
          schoolName: "Jokpe Model School",
          admissionNumber: `VOL-${String(studentIndex + 1).padStart(3, "0")}`,
          status: "ACTIVE",
        },
      });
    }
  }
  for (let teacherIndex = 0; teacherIndex < teachers.length; teacherIndex++) {
    await prisma.teacher.upsert({
      where: { userId: teachers[teacherIndex].id },
      update: {},
      create: {
        userId: teachers[teacherIndex].id,
        staffId: `T-${String(teacherIndex + 1).padStart(3, "0")}`,
      },
    });
  }

  // PROMPT 6: demo arcade progress so the leaderboard and badge shelf look alive.
  const gameSeeds = [
    { xp: 540, streak: 4, plays: 11, perfectGames: 3, daily: true, memory: true, spelling: false, science: true },
    { xp: 210, streak: 3, plays: 7, perfectGames: 2, daily: true, memory: false, spelling: true, science: false },
    { xp: 150, streak: 2, plays: 5, perfectGames: 1, daily: false, memory: true, spelling: false, science: false },
    { xp: 80, streak: 1, plays: 3, perfectGames: 1, daily: false, memory: false, spelling: false, science: false },
    { xp: 40, streak: 1, plays: 2, perfectGames: 0, daily: false, memory: false, spelling: false, science: false },
    { xp: 0, streak: 0, plays: 0, perfectGames: 0, daily: false, memory: false, spelling: false, science: false },
  ];
  for (let studentIndex = 0; studentIndex < students.length; studentIndex++) {
    const seed = gameSeeds[studentIndex];
    const badges = badgeIdsFor({
      xp: seed.xp,
      streak: seed.streak,
      plays: seed.plays,
      perfectGames: seed.perfectGames,
      dailyPerfect: seed.daily,
      memoryPerfect: seed.memory,
      spellingPerfect: seed.spelling,
      sciencePerfect: seed.science,
      mathsPerfect: seed.memory,
      englishPerfect: seed.spelling,
    });
    const avatar = [...AVATARS].reverse().find((item) => item.xp <= seed.xp)?.emoji ?? AVATARS[0].emoji;
    const lastPlayedAt = seed.streak > 0 ? new Date() : null;
    await prisma.gameProfile.upsert({
      where: { userId: students[studentIndex].id },
      update: { xp: seed.xp, streak: seed.streak, plays: seed.plays, badges: { set: badges }, avatar, lastPlayedAt },
      create: {
        userId: students[studentIndex].id,
        xp: seed.xp,
        streak: seed.streak,
        plays: seed.plays,
        badges,
        avatar,
        lastPlayedAt,
      },
    });
  }

  // Today's Daily Quiz scores for learners 2-5; learner 1 keeps today's quiz free to play.
  const todayKey = dayKey();
  const dailySeeds = [
    { studentIndex: 1, correct: 5, total: 5 },
    { studentIndex: 2, correct: 4, total: 5 },
    { studentIndex: 3, correct: 3, total: 5 },
    { studentIndex: 4, correct: 2, total: 5 },
  ];
  for (const seed of dailySeeds) {
    const userId = students[seed.studentIndex].id;
    const existing = await prisma.gamePlay.findFirst({
      where: { userId, game: GameType.DAILY_QUIZ, dayKey: todayKey },
    });
    if (!existing) {
      await prisma.gamePlay.create({
        data: {
          userId,
          game: GameType.DAILY_QUIZ,
          points: seed.correct * 10 + (seed.correct === seed.total ? 10 : 0),
          correct: seed.correct,
          total: seed.total,
          perfect: seed.correct === seed.total,
          dayKey: todayKey,
        },
      });
    }
  }

  for (const teacher of teachers) {
    for (const className of ["Basic 1 A", "Basic 2 A", "JHS 1 A"]) {
      await prisma.teacherClass.upsert({
        where: { teacherId_classId: { teacherId: teacher.id, classId: classIds[className] } },
        update: {},
        create: { teacherId: teacher.id, classId: classIds[className] },
      });
    }
  }

  // School Admin's subject assignments (these drive the teacher's score sheet).
  const taughtSubjects = ["ENG", "MTH", "SCI", "HIS", "SST", "COM"];
  for (const cls of classes) {
    for (const code of taughtSubjects) {
      await prisma.classSubject.upsert({
        where: { classId_subjectId: { classId: classIds[cls.name], subjectId: subjectIds[code] } },
        update: {},
        create: {
          classId: classIds[cls.name],
          subjectId: subjectIds[code],
          teacherId: teachers[taughtSubjects.indexOf(code) % teachers.length].id,
        },
      });
    }
  }

  // A sample weekly timetable so learners see a real schedule on day one.
  const timetableSeeds = [
    { className: "Basic 1 A", day: 1, period: 1, subject: "ENG", teacher: 0 },
    { className: "Basic 1 A", day: 1, period: 2, subject: "MTH", teacher: 1 },
    { className: "Basic 1 A", day: 2, period: 1, subject: "SCI", teacher: 2 },
    { className: "Basic 1 A", day: 3, period: 3, subject: "COM", teacher: 0 },
    { className: "Basic 1 A", day: 5, period: 2, subject: "HIS", teacher: 1 },
    { className: "JHS 1 A", day: 1, period: 1, subject: "MTH", teacher: 1 },
    { className: "JHS 1 A", day: 2, period: 2, subject: "ENG", teacher: 0 },
    { className: "JHS 1 A", day: 4, period: 4, subject: "SST", teacher: 2 },
  ];
  for (const entry of timetableSeeds) {
    const classId = classIds[entry.className];
    await prisma.timetableEntry.upsert({
      where: { classId_dayOfWeek_period: { classId, dayOfWeek: entry.day, period: entry.period } },
      update: { subjectId: subjectIds[entry.subject], teacherId: teachers[entry.teacher].id, schoolId: mainSchoolId },
      create: {
        schoolId: mainSchoolId,
        classId,
        subjectId: subjectIds[entry.subject],
        teacherId: teachers[entry.teacher].id,
        dayOfWeek: entry.day,
        period: entry.period,
        startTime: ["08:00", "08:45", "09:45", "10:30", "11:30", "12:15", "14:00", "14:45"][entry.period - 1],
        endTime: ["08:45", "09:30", "10:30", "11:15", "12:15", "13:00", "14:45", "15:30"][entry.period - 1],
      },
    });
  }

  const scoreSubjects = ["ENG", "MTH", "SCI", "SST"];
  for (let studentIndex = 0; studentIndex < students.length; studentIndex++) {
    for (let subjectIndex = 0; subjectIndex < scoreSubjects.length; subjectIndex++) {
      const classwork = 45 + ((studentIndex * 7 + subjectIndex * 13) % 50);
      const exam = 45 + ((studentIndex * 5 + subjectIndex * 11) % 52);
      const value = weighted(classwork, exam);
      await prisma.score.upsert({
        where: {
          studentId_subjectId_term_year: {
            studentId: students[studentIndex].id,
            subjectId: subjectIds[scoreSubjects[subjectIndex]],
            term: Term.FIRST,
            year,
          },
        },
        update: { value, classwork, exam },
        create: {
          studentId: students[studentIndex].id,
          subjectId: subjectIds[scoreSubjects[subjectIndex]],
          classId: students[studentIndex].classId!,
          teacherId: teachers[studentIndex % teachers.length].id,
          term: Term.FIRST,
          year,
          value,
          classwork,
          exam,
        },
      });
    }
  }

  for (let studentIndex = 0; studentIndex < students.length; studentIndex++) {
    for (const daysAgo of [3, 2, 1]) {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() - daysAgo);
      date.setUTCHours(0, 0, 0, 0);
      const status =
        studentIndex === 3 && daysAgo === 2
          ? AttendanceStatus.ABSENT
          : studentIndex === 5 && daysAgo === 1
            ? AttendanceStatus.LATE
            : AttendanceStatus.PRESENT;
      await prisma.attendance.upsert({
        where: { studentId_date: { studentId: students[studentIndex].id, date } },
        update: { status },
        create: {
          studentId: students[studentIndex].id,
          classId: students[studentIndex].classId!,
          date,
          status,
          teacherId: teachers[0].id,
        },
      });
    }
  }

  const shiftDate = (days: number) => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + days);
    date.setUTCHours(0, 0, 0, 0);
    return date;
  };
  const assignmentSeeds = [
    {
      title: "My Family Drawing",
      description: "Draw your family and write three sentences about them.",
      subject: "ENG",
      className: "Basic 1 A",
      due: shiftDate(7),
    },
    {
      title: "Counting to 100",
      description: "Practise counting in tens and write numbers 1 to 100.",
      subject: "MTH",
      className: "Basic 2 A",
      due: shiftDate(5),
    },
    {
      title: "Plants Around Us",
      description: "Name five plants you can find in your community.",
      subject: "SCI",
      className: "JHS 1 A",
      due: shiftDate(10),
    },
  ];
  for (const assignment of assignmentSeeds) {
    const existing = await prisma.assignment.findFirst({
      where: { title: assignment.title, schoolId: mainSchoolId },
    });
    if (!existing) {
      await prisma.assignment.create({
        data: {
          title: assignment.title,
          description: assignment.description,
          dueDate: assignment.due,
          subjectId: subjectIds[assignment.subject],
          classId: classIds[assignment.className],
          teacherId: teachers[0].id,
          schoolId: mainSchoolId,
        },
      });
    }
  }

  const resourceSeeds = [
    { title: "Learn the Alphabet", emoji: "🔤", url: "https://www.bbc.co.uk/bitesize", className: "Basic 1 A" },
    { title: "Times Table Fun", emoji: "✖️", url: "https://www.mathsisfun.com/timestable.html", className: "Basic 2 A" },
    { title: "Simple Machines", emoji: "⚙️", url: "https://www.bbc.co.uk/bitesize", className: "JHS 1 A" },
    { title: "Ghana History for Kids", emoji: "🇬🇭", url: "https://www.britannica.com/place/Ghana", className: null },
  ];
  for (const resource of resourceSeeds) {
    const existing = await prisma.resource.findFirst({
      where: { title: resource.title, schoolId: mainSchoolId },
    });
    if (!existing) {
      await prisma.resource.create({
        data: {
          title: resource.title,
          emoji: resource.emoji,
          url: resource.url,
          classId: resource.className ? classIds[resource.className] : null,
          schoolId: mainSchoolId,
          uploadedById: teachers[0].id,
        },
      });
    }
  }

  // PROMPT 5: sample Developer Resource Hub content, published to every school.
  const developerResources = [
    {
      title: "Phonics Sounds — Letter A",
      description: "Listen and repeat the sound, then find things around you that start with A.",
      emoji: "🎧",
      kind: ResourceKind.AUDIO,
      band: ClassBand.KG,
      subject: "ENG",
      url: "https://www.w3schools.com/html/horse.mp3",
    },
    {
      title: "The Water Cycle — fun video lesson",
      description: "A short cartoon that explains evaporation, clouds and rain.",
      emoji: "🎬",
      kind: ResourceKind.VIDEO,
      band: ClassBand.PRIMARY,
      subject: "SCI",
      url: "https://www.w3schools.com/html/mov_bbb.mp4",
    },
    {
      title: "Basic 1 English Workbook",
      description: "A printable PDF workbook for reading and writing practice.",
      emoji: "📄",
      kind: ResourceKind.PDF,
      band: ClassBand.PRIMARY,
      subject: "ENG",
      url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    },
    {
      title: "Ghana Independence Day photo",
      description: "A bright picture to start a class conversation about our flag and history.",
      emoji: "🖼️",
      kind: ResourceKind.PHOTO,
      band: ClassBand.KG,
      subject: "COM",
      url: "/site/hero-jokpe.svg",
    },
    {
      title: "Maths Games for Primary",
      description: "Fun online games for addition, subtraction and times tables.",
      emoji: "🔗",
      kind: ResourceKind.LINK,
      band: ClassBand.PRIMARY,
      subject: "MTH",
      url: "https://www.mathsisfun.com/",
    },
  ];
  for (const resource of developerResources) {
    const existing = await prisma.resource.findFirst({
      where: { title: resource.title, schoolId: null },
    });
    if (!existing) {
      await prisma.resource.create({
        data: {
          title: resource.title,
          description: resource.description,
          emoji: resource.emoji,
          kind: resource.kind,
          band: resource.band,
          subjectId: subjectIds[resource.subject],
          url: resource.url,
          schoolId: null,
          classId: null,
          uploadedById: admins[0].id,
        },
      });
    }
  }

  const quizSeed = {
    title: "Fractions Fun Quiz",
    description: "Let's see how well you know halves, quarters and sharing equally.",
    emoji: "🧠",
    band: ClassBand.PRIMARY,
    subject: "MTH",
    questions: [
      {
        prompt: "What is 1/2 + 1/4?",
        options: ["1/4", "3/4", "1/6", "2/8"],
        answerIndex: 1,
      },
      {
        prompt: "Which fraction is the same as one half?",
        options: ["2/4", "1/3", "3/4", "1/5"],
        answerIndex: 0,
      },
      {
        prompt: "Share 12 oranges equally between 3 children. How many does each child get?",
        options: ["2", "3", "4", "6"],
        answerIndex: 2,
      },
    ],
  };
  const existingQuiz = await prisma.resource.findFirst({
    where: { title: quizSeed.title, schoolId: null },
  });
  if (!existingQuiz) {
    await prisma.resource.create({
      data: {
        title: quizSeed.title,
        description: quizSeed.description,
        emoji: quizSeed.emoji,
        kind: ResourceKind.QUIZ,
        band: quizSeed.band,
        subjectId: subjectIds[quizSeed.subject],
        schoolId: null,
        classId: null,
        uploadedById: admins[0].id,
        quizQuestions: {
          create: quizSeed.questions.map((question, position) => ({
            prompt: question.prompt,
            options: question.options,
            answerIndex: question.answerIndex,
            position,
          })),
        },
      },
    });
  }

  const announcementSeeds = [
    {
      title: "Welcome to Jokpe EduTrk! 🎉",
      body: "A new term is here. Let's learn, play and grow together — from Jokpe to Hohoe and beyond!",
      emoji: "🎉",
      authorId: admins[0].id,
      fields: {},
    },
    {
      title: "Volta Region Sports Day 🏃",
      body: "All schools in the Volta Region are invited to the inter-school sports festival.",
      emoji: "🏃",
      authorId: admins[1].id,
      fields: { regionId: regionIds["VOL"] },
    },
    {
      title: "Jokpe Municipal Reading Week 📖",
      body: "Schools in Jokpe Municipal will hold a reading week. Send your lists to your class teacher.",
      emoji: "📖",
      authorId: admins[2].id,
      fields: { regionId: regionIds["VOL"], districtId: districtIds["JMD"] },
    },
    {
      title: "Jokpe Central Science Fair 🔬",
      body: "Circuit schools: show us your best science projects! Entries close on Friday.",
      emoji: "🔬",
      authorId: admins[3].id,
      fields: { regionId: regionIds["VOL"], districtId: districtIds["JMD"], circuitId: circuitIds["JCC"] },
    },
    {
      title: "Parent-Teacher Meeting 🤝",
      body: "Dear parents, join us on Friday to talk about your child's progress.",
      emoji: "🤝",
      authorId: admins[4].id,
      fields: { ...jokpe },
    },
  ];
  for (const announcement of announcementSeeds) {
    const existing = await prisma.announcement.findFirst({
      where: { title: announcement.title, ...announcement.fields },
    });
    if (!existing) {
      await prisma.announcement.create({
        data: {
          title: announcement.title,
          body: announcement.body,
          emoji: announcement.emoji,
          authorId: announcement.authorId,
          ...announcement.fields,
        },
      });
    }
  }

  // One ready-to-use invite at each level of the chain reaction.
  const inviteSeeds = [
    {
      token: "VOLOTI",
      role: Role.REGION_ADMIN,
      inviterId: admins[0].id,
      email: null,
      message: "Come and build the Oti Region team! 🌍",
      regionId: regionIds["OTI"],
      districtId: null,
      circuitId: null,
      schoolId: null,
      classIds: [] as string[],
    },
    {
      token: "HOH9DC",
      role: Role.DISTRICT_ADMIN,
      inviterId: admins[1].id,
      email: null,
      message: "Your district is waiting for you. 🏙️",
      regionId: regionIds["VOL"],
      districtId: districtIds["HHM"],
      circuitId: null,
      schoolId: null,
      classIds: [] as string[],
    },
    {
      token: "HOC5CC",
      role: Role.CIRCUIT_ADMIN,
      inviterId: admins[2].id,
      email: null,
      message: "Let's get Hohoe Circuit moving! 🧭",
      regionId: regionIds["VOL"],
      districtId: districtIds["HHM"],
      circuitId: circuitIds["HOC"],
      schoolId: null,
      classIds: [] as string[],
    },
    {
      token: "HCS3SC",
      role: Role.SCHOOL_ADMIN,
      inviterId: admins[3].id,
      email: null,
      message: "Welcome aboard, headteacher! 🏫",
      regionId: regionIds["VOL"],
      districtId: districtIds["HHM"],
      circuitId: circuitIds["HOC"],
      schoolId: schoolIds["HCS-003"],
      classIds: [] as string[],
    },
    {
      token: "JKP7TC",
      role: Role.TEACHER,
      inviterId: admins[4].id,
      email: "new.teacher@jokpe-edu.gov.gh",
      message: "We would love to have you teach with us! 👩‍🏫",
      regionId: jokpe.regionId,
      districtId: jokpe.districtId,
      circuitId: jokpe.circuitId,
      schoolId: mainSchoolId,
      classIds: [classIds["Basic 1 A"]],
    },
  ];
  const inviteExpiry = new Date(Date.now() + 7 * 86_400_000);
  for (const invite of inviteSeeds) {
    await prisma.invite.upsert({
      where: { token: invite.token },
      update: { classIds: invite.classIds, message: invite.message },
      create: { ...invite, status: InviteStatus.PENDING, expiresAt: inviteExpiry },
    });
  }

  // PROMPT 4: every Region, District, Circuit and School gets a public website
  // the moment it exists. ensureSeedSite() is idempotent, so re-seeding is safe.
  for (const region of regions) {
    await ensureSeedSite(SiteLevel.REGION, regionIds[region.code], region.name);
  }
  for (const district of districts) {
    await ensureSeedSite(SiteLevel.DISTRICT, districtIds[district.code], district.name);
  }
  for (const circuit of circuits) {
    await ensureSeedSite(SiteLevel.CIRCUIT, circuitIds[circuit.code], circuit.name);
  }
  for (const school of schools) {
    await ensureSeedSite(SiteLevel.SCHOOL, schoolIds[school.code], school.name);
  }

  // Rich demo content for the main Jokpe school. Existing edits are preserved.
  const mainSite = await ensureSeedSite(
    SiteLevel.SCHOOL,
    mainSchoolId,
    "Jokpe Model School"
  );
  if (!mainSite.headteacherName) {
    await prisma.siteContent.update({
      where: { id: mainSite.id },
      data: {
        tagline: "Learn · Play · Grow by Lake Volta",
        about:
          "Jokpe Model School is a happy, welcoming school in Jokpe Central. Our teachers help every child read with confidence, solve problems with courage, and discover the joy of learning. We believe in strong basics, kind hearts, and plenty of play.",
        headteacherName: "Mr. Fekpe Davor",
        headteacherMessage:
          "Woezɔ! Welcome to our school family. Every child who walks through our gate is precious. Together with our teachers and parents, we are building a safe place where every learner can shine. Please visit us — our doors and our hearts are open.",
        contactEmail: "school@jokpe-edu.gov.gh",
        contactPhone: "+233 24 000 0000",
        address: "Jokpe Central, Jokpe Municipal District, Volta Region",
        logo: "/brand/jokpe-logo.png",
        heroPhoto: "/site/hero-jokpe.svg",
        primaryColor: "#7c5cff",
        accentColor: "#2ec4a6",
      },
    });
  }

  const siteNewsSeeds = [
    {
      title: "Our new library corner is open!",
      body: "Thanks to our wonderful parents, every class now has a cosy reading corner with new storybooks. Come and borrow a book today!",
      emoji: "📚",
      image: "/site/classroom.svg",
    },
    {
      title: "Sports Day fun on the field",
      body: "What a joyful Sports Day! Learners ran, jumped, cheered and showed great teamwork. Well done to the Green House for winning the relay.",
      emoji: "🏃",
      image: "/site/sports.svg",
    },
    {
      title: "Garden Club plants new seedlings",
      body: "Our Garden Club learners planted tomatoes and flowers this week. They are learning to care for nature — and each other.",
      emoji: "🌱",
      image: "/site/garden.svg",
    },
  ];
  for (const post of siteNewsSeeds) {
    const existing = await prisma.siteNews.findFirst({
      where: { siteId: mainSite.id, title: post.title },
    });
    if (!existing) {
      await prisma.siteNews.create({ data: { siteId: mainSite.id, ...post } });
    }
  }

  const gallerySeeds = [
    { url: "/site/classroom.svg", caption: "Our bright classroom" },
    { url: "/site/sports.svg", caption: "Sports Day teamwork" },
    { url: "/site/garden.svg", caption: "Garden Club growers" },
    { url: "/site/hero-jokpe.svg", caption: "Welcome to our school" },
  ];
  for (const photo of gallerySeeds) {
    const existing = await prisma.sitePhoto.findFirst({
      where: { siteId: mainSite.id, url: photo.url },
    });
    if (!existing) {
      await prisma.sitePhoto.create({ data: { siteId: mainSite.id, ...photo } });
    }
  }

  await prisma.auditLog.create({
    data: { actorName: "System", action: "SEED", summary: `Jokpe EduTrk demo data seeded for ${year} 🌱` },
  });

  console.log(`✅ Seed complete! Demo password: ${DEMO_PASSWORD}`);
  console.log("   Volta Region is the prioritised demo region.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
