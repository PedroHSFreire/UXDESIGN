import { v4 as uuidv4 } from "uuid";
import { allQuery, getQuery, runQuery } from "../database/connection.js";
import { ExamRequest } from "../types/index.js";

export class ExamRequestModel {
  static async create(input: Omit<ExamRequest, "id" | "created">): Promise<string> {
    const id = uuidv4();
    await runQuery(
      `INSERT INTO ExamRequest (id, appointment_id, doctor_id, pacient_id, exam_type, description)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, input.appointment_id, input.doctor_id, input.pacient_id, input.exam_type, input.description ?? null]
    );
    return id;
  }

  static async findById(id: string): Promise<ExamRequest | undefined> {
    return getQuery<ExamRequest>("SELECT * FROM ExamRequest WHERE id = ?", [id]);
  }

  static async findByDoctorId(doctorId: string): Promise<ExamRequest[]> {
    return allQuery<ExamRequest>(
      `SELECT e.*, p.name AS patient_name, p.email AS patient_email
       FROM ExamRequest e JOIN Pacient p ON p.id = e.pacient_id
       WHERE e.doctor_id = ? ORDER BY e.created DESC`,
      [doctorId]
    );
  }

  static async findByPacientId(pacientId: string): Promise<ExamRequest[]> {
    return allQuery<ExamRequest>(
      `SELECT e.*, d.name AS doctor_name
       FROM ExamRequest e JOIN Doctor d ON d.id = e.doctor_id
       WHERE e.pacient_id = ? ORDER BY e.created DESC`,
      [pacientId]
    );
  }

  static async updateStatus(id: string, doctorId: string, status: ExamRequest["status"]): Promise<boolean> {
    const ownedRequest = await getQuery<{ id: string }>(
      "SELECT id FROM ExamRequest WHERE id = ? AND doctor_id = ?",
      [id, doctorId]
    );
    if (!ownedRequest) return false;
    await runQuery(
      "UPDATE ExamRequest SET status = ? WHERE id = ? AND doctor_id = ?",
      [status, id, doctorId]
    );
    return true;
  }
}
