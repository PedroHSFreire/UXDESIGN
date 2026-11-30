/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Clock,
  User,
  Bell,
  CheckCircle2,
  XCircle,
  LogOut,
  AlertCircle,
  Phone,
  MapPin,
  RefreshCw,
  FileText,
} from "lucide-react";
import { useDoctorAppointments } from "../../lib/hooks/useDoctorAppointments";
import ClinicalRecordModal, {
  ClinicalRecordFields,
} from "../../../components/ClinicalRecordModal";
import { examRequestService, type ExamRequest } from "../../lib/service/examRequestService";

// Função para mapear status do back-end para o front-end
const mapAppointmentStatus = (status: string) => {
  switch (status) {
    case "agendada":
      return "pending";
    case "confirmada":
      return "accepted";
    case "cancelada":
      return "rejected";
    case "realizada":
      return "completed";
    default:
      return "pending";
  }
};

export default function DoctorDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();

  // Usar o hook para buscar agendamentos reais
  const {
    appointments: realAppointments,
    loading: appointmentsLoading,
    error: appointmentsError,
    refetch: refetchAppointments,
    updateAppointmentStatus,
    updateAppointmentClinical,
  } = useDoctorAppointments(session?.user?.id);

  const [examRequests, setExamRequests] = useState<ExamRequest[]>([]);
  const [examError, setExamError] = useState("");
  const [examHistoryAppointmentId, setExamHistoryAppointmentId] = useState<string | null>(null);
  const [examTarget, setExamTarget] = useState<{ id: string; patientName: string } | null>(null);
  const [examType, setExamType] = useState("");
  const [examDescription, setExamDescription] = useState("");
  const [savingExam, setSavingExam] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "pending" | "accepted" | "rejected" | "completed"
  >("pending");
  const [activeSection, setActiveSection] = useState<"appointments" | "exams">(
    "appointments"
  );
  const [refreshing, setRefreshing] = useState(false);
  const [clinicalModalAppointment, setClinicalModalAppointment] = useState<{
    id: string;
    patientName: string;
    diagnosis?: string;
    prescription?: string;
    doctor_notes?: string;
    prescription_details?: import("../../lib/service/appointmentService").PrescriptionMedication[];
  } | null>(null);
  const clinicalRecordInitialValues = useMemo(() => ({
    diagnosis: clinicalModalAppointment?.diagnosis,
    prescription: clinicalModalAppointment?.prescription,
    doctor_notes: clinicalModalAppointment?.doctor_notes,
    prescription_details: clinicalModalAppointment?.prescription_details,
  }), [clinicalModalAppointment]);

  // Converter agendamentos reais para o formato do front-end
  const mappedAppointments = useMemo(() => {
    return realAppointments.map((apt) => ({
      id: apt.id,
      patientName: apt.patient_name || "Paciente",
      patientEmail: apt.patient_email || "",
      patientPhone: apt.patient_phone,
      date: new Date(apt.date_time).toLocaleDateString("pt-BR"),
      time: new Date(apt.date_time).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      date_time: apt.date_time,
      status: mapAppointmentStatus(apt.status),
      notes: apt.symptoms,
      specialty: apt.specialty,
      type: apt.type,
      diagnosis: apt.diagnosis,
      prescription: apt.prescription,
      doctor_notes: apt.doctor_notes,
      prescription_details: apt.prescription_details,
    }));
  }, [realAppointments]);

  const loadExamRequests = useCallback(async () => {
    try {
      setExamError("");
      setExamRequests(await examRequestService.listMine());
    } catch (error) {
      setExamError(error instanceof Error ? error.message : "Não foi possível carregar os pedidos de exame");
    }
  }, []);

  // Redirect if not logged in as doctor
  useEffect(() => {
    if (status === "authenticated" && session?.user?.role === "pacient") {
      router.replace("/pacient/dashboard");
      return;
    }
    if (status === "unauthenticated") {
      router.push("/doctor/login");
      return;
    }

    if (status === "authenticated") {
      loadExamRequests();
    }
  }, [status, router, loadExamRequests]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetchAppointments();
    setRefreshing(false);
  };

  // Funções para manipular agendamentos reais
  const handleAcceptAppointment = useCallback(
    async (appointmentId: string) => {
      try {
        await updateAppointmentStatus(appointmentId, "confirmada");
        console.log(`Consulta ${appointmentId} aceita`);
      } catch (err) {
        console.error("Erro ao aceitar consulta:", err);
      }
    },
    [updateAppointmentStatus]
  );

  const handleCompleteAppointment = useCallback(
    async (appointmentId: string) => {
      try {
        await updateAppointmentStatus(appointmentId, "realizada");
        console.log(`Consulta ${appointmentId} concluída`);
      } catch (err) {
        console.error("Erro ao concluir consulta:", err);
      }
    },
    [updateAppointmentStatus]
  );

  const handleRejectAppointment = useCallback(
    async (appointmentId: string) => {
      try {
        await updateAppointmentStatus(appointmentId, "cancelada");
        console.log(`Consulta ${appointmentId} recusada`);
      } catch (err) {
        console.error("Erro ao recusar consulta:", err);
      }
    },
    [updateAppointmentStatus]
  );

  const handleSaveClinicalRecord = useCallback(
    async (data: ClinicalRecordFields) => {
      if (!clinicalModalAppointment) return;
      await updateAppointmentClinical(clinicalModalAppointment.id, data);
    },
    [clinicalModalAppointment, updateAppointmentClinical]
  );

  const handleCreateExamRequest = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!examTarget) return;
    setSavingExam(true);
    setExamError("");
    try {
      await examRequestService.create({
        appointment_id: examTarget.id,
        exam_type: examType.trim(),
        description: examDescription.trim(),
      });
      setExamTarget(null);
      setExamType("");
      setExamDescription("");
      await loadExamRequests();
      setActiveSection("exams");
    } catch (error) {
      setExamError(error instanceof Error ? error.message : "Não foi possível solicitar o exame");
    } finally {
      setSavingExam(false);
    }
  };

  const hasClinicalContent = (appointment: {
    diagnosis?: string;
    prescription?: string;
    doctor_notes?: string;
    prescription_details?: import("../../lib/service/appointmentService").PrescriptionMedication[];
  }) =>
    Boolean(
      appointment.diagnosis ||
        appointment.prescription ||
        appointment.doctor_notes
        || appointment.prescription_details?.length
    );

  const handleUpdateExamStatus = async (examId: string, status: ExamRequest["status"]) => {
    try {
      await examRequestService.updateStatus(examId, status);
      await loadExamRequests();
    } catch (error) {
      setExamError(error instanceof Error ? error.message : "Não foi possível atualizar o pedido");
    }
  };

  // Filtrar agendamentos por status
  const filteredAppointments = useMemo(() => {
    return mappedAppointments.filter((apt) => apt.status === activeTab);
  }, [mappedAppointments, activeTab]);

  // Contadores para estatísticas
  const pendingCount = useMemo(
    () => mappedAppointments.filter((apt) => apt.status === "pending").length,
    [mappedAppointments]
  );

  const acceptedCount = useMemo(
    () => mappedAppointments.filter((apt) => apt.status === "accepted").length,
    [mappedAppointments]
  );

  const rejectedCount = useMemo(
    () => mappedAppointments.filter((apt) => apt.status === "rejected").length,
    [mappedAppointments]
  );

  const completedCount = useMemo(
    () => mappedAppointments.filter((apt) => apt.status === "completed").length,
    [mappedAppointments]
  );

  const handleSignOut = async () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    await signOut({ redirect: false });
    router.push("/doctor/login");
  };

  if (status === "loading" || appointmentsLoading) {
    return (
      <div className="min-h-screen bg-linear-to-br from-blue-50 to-teal-100 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Carregando agendamentos...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-teal-100">
      {/* Header */}
      <header className="bg-white shadow-md border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-center">
            <div>
              <h1 className="text-xl md:text-3xl font-bold text-gray-900">
                Dashboard do Médico
              </h1>
              <p className="text-gray-600 mt-1 text-sm md:text-base">
                Dr(a). {session.user?.name || "Médico"}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-4">
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="flex items-center justify-center gap-2 px-3 py-2.5 sm:px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 text-sm sm:text-base"
              >
                <RefreshCw
                  className={`w-5 h-5 ${refreshing ? "animate-spin" : ""}`}
                />
                Atualizar
              </button>
              <button
                onClick={() => router.push("/doctor/profile")}
                className="hidden md:flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
              >
                <User className="w-5 h-5" />
                Perfil
              </button>
              <button
                onClick={handleSignOut}
                className="flex items-center justify-center gap-2 px-3 py-2.5 sm:px-4 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors text-sm sm:text-base"
              >
                <LogOut className="w-5 h-5" />
                Sair
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-6 mb-6 sm:mb-8">
          <div className="bg-white rounded-xl shadow-md p-4 sm:p-6 border-l-4 border-blue-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Consultas Pendentes</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">
                  {pendingCount}
                </p>
              </div>
              <Bell className="hidden sm:block w-12 h-12 text-blue-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-4 sm:p-6 border-l-4 border-green-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Consultas Aceitas</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">
                  {acceptedCount}
                </p>
              </div>
              <CheckCircle2 className="hidden sm:block w-12 h-12 text-green-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-4 sm:p-6 border-l-4 border-red-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Consultas Recusadas</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">
                  {rejectedCount}
                </p>
              </div>
              <XCircle className="hidden sm:block w-12 h-12 text-red-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-4 sm:p-6 border-l-4 border-purple-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Consultas Realizadas</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">
                  {completedCount}
                </p>
              </div>
              <CheckCircle2 className="hidden sm:block w-12 h-12 text-purple-600 opacity-20" />
            </div>
          </div>
        </div>

        {/* Error Message */}
        {appointmentsError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl">
            <div className="flex items-center text-red-700">
              <AlertCircle className="w-5 h-5 mr-2" />
              <span className="font-medium">
                Erro ao carregar agendamentos: {appointmentsError}
              </span>
            </div>
          </div>
        )}

        {/* Section Selector */}
        <div className="mb-8 flex flex-col gap-2 sm:flex-row">
          <button
            onClick={() => setActiveSection("exams")}
            className={`min-w-0 flex-1 rounded-lg px-3 py-3 text-sm font-semibold transition-colors sm:px-6 ${
              activeSection === "exams"
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            📋 Requisições de Exames (
            {examRequests.filter((e) => e.status === "pending").length})
          </button>
          <button
            onClick={() => setActiveSection("appointments")}
            className={`min-w-0 flex-1 rounded-lg px-3 py-3 text-sm font-semibold transition-colors sm:px-6 ${
              activeSection === "appointments"
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            📅 Consultas Agendadas ({mappedAppointments.length})
          </button>
        </div>

        {/* Exams Section */}
        {activeSection === "exams" && (
          <div className="bg-white rounded-xl shadow-md overflow-hidden mb-8">
            <div className="p-6">
              {examError && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{examError}</p>}
              {examRequests.length === 0 ? (
                <div className="text-center py-12">
                  <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 text-lg">
                    Nenhum pedido de exame registrado
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {examRequests.map((exam) => (
                      <div
                        key={exam.id}
                        className="border border-gray-200 rounded-lg p-4 hover:shadow-lg transition-shadow bg-gray-50"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <div className="flex items-start gap-3 mb-4">
                              <User className="w-5 h-5 text-blue-600 mt-1 shrink-0" />
                              <div>
                                <p className="font-semibold text-gray-900">
                                  {exam.patient_name || "Paciente"}
                                </p>
                                <p className="text-sm text-gray-600">
                                  {exam.patient_email}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div>
                            <div className="space-y-2">
                              <div className="flex items-center gap-2 text-gray-700">
                                <span className="font-semibold">
                                  Tipo de Exame:
                                </span>
                                <span className="text-blue-600 font-bold">
                                  {exam.exam_type}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-gray-700">
                                <Clock className="w-5 h-5 text-teal-600" />
                                <span className="text-sm">
                                  {new Date(
                                    exam.created || ""
                                  ).toLocaleDateString("pt-BR")}
                                </span>
                              </div>
                              {exam.description && (
                                <div className="flex items-start gap-2 text-sm text-gray-600 mt-3">
                                  <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
                                  <span>{exam.description}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {exam.status === "pending" ? (
                          <div className="flex gap-3 mt-4 pt-4 border-t border-gray-200">
                            <button onClick={() => handleUpdateExamStatus(exam.id, "completed")} className="flex-1 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors">
                              <CheckCircle2 className="w-5 h-5" /> Marcar concluído
                            </button>
                            <button onClick={() => handleUpdateExamStatus(exam.id, "cancelled")} className="flex-1 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors">
                              <XCircle className="w-5 h-5" /> Cancelar pedido
                            </button>
                          </div>
                        ) : (
                          <p className="mt-4 border-t border-gray-200 pt-3 text-sm font-medium text-gray-600">Status: {exam.status === "completed" ? "Concluído" : "Cancelado"}</p>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Appointments Section */}
        {activeSection === "appointments" && (
          <div className="bg-white rounded-xl shadow-md overflow-hidden mb-8">
            {/* Tabs */}
            <div className="grid grid-cols-2 border-b border-gray-200 sm:flex">
              {(["pending", "accepted", "rejected", "completed"] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`min-w-0 py-3 px-2 text-xs font-semibold transition-colors sm:flex-1 sm:px-6 sm:py-4 sm:text-base ${
                      activeTab === tab
                        ? "bg-blue-600 text-white"
                        : "text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {tab === "pending" && `Pendentes (${pendingCount})`}
                    {tab === "accepted" && `Aceitas (${acceptedCount})`}
                    {tab === "rejected" && `Recusadas (${rejectedCount})`}
                    {tab === "completed" && `Realizadas (${completedCount})`}
                  </button>
                )
              )}
            </div>

            {/* Appointments List */}
            <div className="p-6">
              {filteredAppointments.length === 0 ? (
                <div className="text-center py-12">
                  <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 text-lg">
                    {activeTab === "pending" && "Nenhuma consulta pendente"}
                    {activeTab === "accepted" && "Nenhuma consulta aceita"}
                    {activeTab === "rejected" && "Nenhuma consulta recusada"}
                    {activeTab === "completed" && "Nenhuma consulta realizada"}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredAppointments.map((appointment) => (
                    <div
                      key={appointment.id}
                      className="border border-gray-200 rounded-lg p-4 hover:shadow-lg transition-shadow bg-gray-50"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Left side - Patient Info */}
                        <div>
                          <div className="flex items-start gap-3 mb-4">
                            <User className="w-5 h-5 text-blue-600 mt-1 shrink-0" />
                            <div>
                              <p className="font-semibold text-gray-900">
                                {appointment.patientName}
                              </p>
                              <p className="text-sm text-gray-600">
                                {appointment.patientEmail}
                              </p>
                              {appointment.patientPhone && (
                                <div className="flex items-center gap-2 mt-2 text-sm text-gray-600">
                                  <Phone className="w-4 h-4" />
                                  {appointment.patientPhone}
                                </div>
                              )}
                              {appointment.specialty && (
                                <div className="mt-2">
                                  <span className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
                                    {appointment.specialty}
                                  </span>
                                  <span className="inline-block bg-gray-100 text-gray-800 text-xs px-2 py-1 rounded ml-2">
                                    {appointment.type}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right side - Appointment Info */}
                        <div>
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-gray-700">
                              <Calendar className="w-5 h-5 text-teal-600" />
                              <span className="font-semibold">
                                {appointment.date}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-gray-700">
                              <Clock className="w-5 h-5 text-teal-600" />
                              <span className="font-semibold">
                                {appointment.time}
                              </span>
                            </div>
                            {appointment.notes && (
                              <div className="flex items-start gap-2 text-sm text-gray-600 mt-3">
                                <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
                                <span>
                                  <strong>Sintomas:</strong> {appointment.notes}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      {appointment.status === "pending" && (
                        <div className="flex gap-3 mt-4 pt-4 border-t border-gray-200">
                          <button
                            onClick={() =>
                              handleAcceptAppointment(appointment.id)
                            }
                            className="flex-1 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
                          >
                            <CheckCircle2 className="w-5 h-5" />
                            Aceitar
                          </button>
                          <button
                            onClick={() =>
                              handleRejectAppointment(appointment.id)
                            }
                            className="flex-1 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
                          >
                            <XCircle className="w-5 h-5" />
                            Recusar
                          </button>
                        </div>
                      )}

                      {appointment.status === "accepted" && (
                        <div className="mt-4 pt-4 border-t border-gray-200 space-y-3">
                          <div className="flex items-center justify-between gap-3 flex-wrap">
                            <span className="inline-flex items-center gap-2 text-green-600 font-semibold">
                              <CheckCircle2 className="w-5 h-5" />
                              Consulta Aceita
                            </span>
                            <div className="flex gap-2">
                              <button
                                onClick={() => setExamTarget({ id: appointment.id, patientName: appointment.patientName })}
                                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                              >
                                <FileText className="w-4 h-4" /> Solicitar exame
                              </button>
                              <button
                                onClick={() =>
                                  setClinicalModalAppointment({
                                    id: appointment.id,
                                    patientName: appointment.patientName,
                                    diagnosis: appointment.diagnosis,
                                    prescription: appointment.prescription,
                                    doctor_notes: appointment.doctor_notes,
                                    prescription_details: appointment.prescription_details,
                                  })
                                }
                                className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                              >
                                <FileText className="w-4 h-4" />
                                {hasClinicalContent(appointment)
                                  ? "Editar atendimento"
                                  : "Registrar atendimento"}
                              </button>
                              <button
                                onClick={() =>
                                  handleCompleteAppointment(appointment.id)
                                }
                                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                Concluir
                              </button>
                            </div>
                          </div>
                          {hasClinicalContent(appointment) && (
                            <div className="text-sm text-gray-600 space-y-1 bg-white rounded-lg p-3 border border-gray-100">
                              {appointment.diagnosis && (
                                <p>
                                  <strong>Diagnóstico:</strong>{" "}
                                  {appointment.diagnosis}
                                </p>
                              )}
                              {appointment.prescription && (
                                <p>
                                  <strong>Prescrição:</strong>{" "}
                                  {appointment.prescription}
                                </p>
                              )}
                              {appointment.doctor_notes && (
                                <p>
                                  <strong>Observações:</strong>{" "}
                                  {appointment.doctor_notes}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {appointment.status === "rejected" && (
                        <div className="mt-4 pt-4 border-t border-gray-200">
                          <span className="inline-flex items-center gap-2 text-red-600 font-semibold">
                            <XCircle className="w-5 h-5" />
                            Consulta Recusada
                          </span>
                        </div>
                      )}

                      {appointment.status === "completed" && (
                        <div className="mt-4 pt-4 border-t border-gray-200 space-y-3">
                          <div className="flex items-center justify-between gap-3 flex-wrap">
                            <span className="inline-flex items-center gap-2 text-purple-600 font-semibold">
                              <CheckCircle2 className="w-5 h-5" />
                              Consulta Realizada
                            </span>
                            <button
                              onClick={async () => {
                                setExamHistoryAppointmentId((current) => current === appointment.id ? null : appointment.id);
                                await loadExamRequests();
                              }}
                              className="flex items-center gap-2 bg-slate-700 hover:bg-slate-800 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                            >
                              <FileText className="w-4 h-4" />
                              {examHistoryAppointmentId === appointment.id ? "Ocultar exames" : `Histórico de exames (${examRequests.filter((exam) => exam.appointment_id === appointment.id).length})`}
                            </button>
                            <button
                              onClick={() => setExamTarget({ id: appointment.id, patientName: appointment.patientName })}
                              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                            >
                              <FileText className="w-4 h-4" /> Solicitar exame
                            </button>
                            <button
                              onClick={() =>
                                setClinicalModalAppointment({
                                  id: appointment.id,
                                  patientName: appointment.patientName,
                                  diagnosis: appointment.diagnosis,
                                  prescription: appointment.prescription,
                                  doctor_notes: appointment.doctor_notes,
                                  prescription_details: appointment.prescription_details,
                                })
                              }
                              className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                            >
                              <FileText className="w-4 h-4" />
                              {hasClinicalContent(appointment)
                                ? "Editar atendimento"
                                : "Registrar atendimento"}
                            </button>
                          </div>
                          {hasClinicalContent(appointment) && (
                            <div className="text-sm text-gray-600 space-y-1 bg-white rounded-lg p-3 border border-gray-100">
                              {appointment.diagnosis && (
                                <p>
                                  <strong>Diagnóstico:</strong>{" "}
                                  {appointment.diagnosis}
                                </p>
                              )}
                              {appointment.prescription && (
                                <p>
                                  <strong>Prescrição:</strong>{" "}
                                  {appointment.prescription}
                                </p>
                              )}
                              {appointment.doctor_notes && (
                                <p>
                                  <strong>Observações:</strong>{" "}
                                  {appointment.doctor_notes}
                                </p>
                              )}
                            </div>
                          )}
                          {examHistoryAppointmentId === appointment.id && (
                            <div className="rounded-lg border border-slate-200 bg-white p-4">
                              <h3 className="mb-3 font-semibold text-gray-900">Histórico de pedidos de exames</h3>
                              {examRequests.filter((exam) => exam.appointment_id === appointment.id).length === 0 ? (
                                <p className="text-sm text-gray-600">Nenhum exame foi solicitado para esta consulta.</p>
                              ) : (
                                <ul className="space-y-3">
                                  {examRequests.filter((exam) => exam.appointment_id === appointment.id).map((exam) => (
                                    <li key={exam.id} className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-medium text-gray-900">{exam.exam_type}</span>
                                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${exam.status === "completed" ? "bg-green-100 text-green-800" : exam.status === "cancelled" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>
                                          {exam.status === "completed" ? "Concluído" : exam.status === "cancelled" ? "Cancelado" : "Pendente"}
                                        </span>
                                      </div>
                                      {exam.description && <p className="mt-2 text-sm text-gray-600">{exam.description}</p>}
                                      {exam.created && <p className="mt-2 text-xs text-gray-500">Solicitado em {new Date(exam.created).toLocaleDateString("pt-BR")}</p>}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <ClinicalRecordModal
        isOpen={!!clinicalModalAppointment}
        onClose={() => setClinicalModalAppointment(null)}
        patientName={clinicalModalAppointment?.patientName}
        initialValues={clinicalRecordInitialValues}
        onSave={handleSaveClinicalRecord}
      />
      {examTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleCreateExamRequest} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Solicitar exame</h2>
              <p className="mt-1 text-sm text-gray-600">Paciente: {examTarget.patientName}</p>
            </div>
            {examError && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{examError}</p>}
            <label className="block text-sm font-medium text-gray-700">Exame solicitado
              <input required maxLength={160} value={examType} onChange={(event) => setExamType(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 p-3 text-gray-900" placeholder="Ex.: Hemograma completo" />
            </label>
            <label className="block text-sm font-medium text-gray-700">Orientações (opcional)
              <textarea maxLength={1000} value={examDescription} onChange={(event) => setExamDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 p-3 text-gray-900" rows={3} placeholder="Informações para o paciente ou laboratório" />
            </label>
            <div className="flex gap-3">
              <button type="button" disabled={savingExam} onClick={() => setExamTarget(null)} className="flex-1 rounded-lg bg-gray-200 px-4 py-3 font-semibold text-gray-800 disabled:opacity-50">Cancelar</button>
              <button type="submit" disabled={savingExam} className="flex-1 rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white disabled:opacity-50">{savingExam ? "Enviando…" : "Enviar pedido"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
