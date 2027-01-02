import { Role } from "@prisma/client";
import { csvText } from "@/lib/csv";

export const USER_IMPORT_COLUMNS = [
  "role", "name", "email", "password", "regionId", "districtId", "circuitId",
  "schoolId", "classId", "classIds", "childIds", "emoji", "phone",
] as const;

export const USER_IMPORT_TEMPLATE = csvText([[...USER_IMPORT_COLUMNS], [
  "STUDENT", "Ama Mensah", "ama@example.edu.gh", "choose-a-strong-password",
  "", "", "", "school-id-from-your-area", "class-id", "", "", "🙂", "",
]]);

export type ImportRowPreview = {
  line: number;
  role: Role;
  name: string;
  email: string;
  schoolId: string | null;
};

export type ImportState = {
  status: "idle" | "error" | "ready" | "done";
  message: string;
  errors: string[];
  rows: ImportRowPreview[];
  count: number;
};

export const initialImportState: ImportState = {
  status: "idle",
  message: "",
  errors: [],
  rows: [],
  count: 0,
};
