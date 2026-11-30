import { NextFunction, Request, Response } from "express";
import { AppointmentModel } from "../models/AppointmentModel.js";
import { ExamRequestModel } from "../models/ExamRequestModel.js";
import { ExamRequest } from "../types/index.js";

const sendError = (res: Response, status: number, error: string) =>
  res.status(status).json({ success: false, error });

export class ExamRequestController {
  static async listMine(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        sendError(res, 401, "Faça login para consultar pedidos de exames");
        return;
      }
      const data = req.user.type === "doctor"
        ? await ExamRequestModel.findByDoctorId(req.user.id)
        : await ExamRequestModel.findByPacientId(req.user.id);
      res.json({ success: true, data });
    } catch (error) { next(error); }
  }

  static async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.user?.type !== "doctor") {
        sendError(res, 403, "Somente o médico pode solicitar exames");
        return;
      }
      const appointmentId = typeof req.body.appointment_id === "string" ? req.body.appointment_id.trim() : "";
      const examType = typeof req.body.exam_type === "string" ? req.body.exam_type.trim() : "";
      const description = typeof req.body.description === "string" ? req.body.description.trim() : "";
      if (!appointmentId || !examType || examType.length > 160 || description.length > 1000) {
        sendError(res, 400, "Informe a consulta e um exame válido (máximo 160 caracteres); a descrição pode ter até 1000 caracteres");
        return;
      }
      const appointment = await AppointmentModel.findById(appointmentId);
      if (!appointment) {
        sendError(res, 404, "Consulta não encontrada");
        return;
      }
      if (appointment.doctor_id !== req.user.id) {
        sendError(res, 403, "Você só pode solicitar exames para suas próprias consultas");
        return;
      }
      const input: Omit<ExamRequest, "id" | "created"> = {
        appointment_id: appointmentId,
        doctor_id: req.user.id,
        pacient_id: appointment.pacient_id,
        exam_type: examType,
        description: description || null,
        status: "pending",
      };
      const id = await ExamRequestModel.create(input);
      const data = await ExamRequestModel.findById(id);
      res.status(201).json({ success: true, data, message: "Pedido de exame criado" });
    } catch (error) { next(error); }
  }

  static async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.user?.type !== "doctor") {
        sendError(res, 403, "Somente o médico pode atualizar o pedido");
        return;
      }
      const status = req.body.status as ExamRequest["status"];
      if (!["pending", "completed", "cancelled"].includes(status)) {
        sendError(res, 400, "Status do exame inválido");
        return;
      }
      const updated = await ExamRequestModel.updateStatus(String(req.params.id), req.user.id, status);
      if (!updated) {
        sendError(res, 404, "Pedido de exame não encontrado");
        return;
      }
      const data = await ExamRequestModel.findById(String(req.params.id));
      res.json({ success: true, data, message: "Pedido de exame atualizado" });
    } catch (error) { next(error); }
  }
}
