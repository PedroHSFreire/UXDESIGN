export interface ExamRequest {
  id: string;
  appointment_id: string;
  doctor_id: string;
  pacient_id: string;
  exam_type: string;
  description?: string | null;
  status: "pending" | "completed" | "cancelled";
  created?: string;
  patient_name?: string;
  patient_email?: string;
  doctor_name?: string;
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080").replace(/\/$/, "");

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.error || result.message || `Falha na API (${response.status})`);
  }
  return result.data as T;
}

export const examRequestService = {
  listMine: () => request<ExamRequest[]>("/api/exam-requests/mine"),
  create: (input: { appointment_id: string; exam_type: string; description?: string }) =>
    request<ExamRequest>("/api/exam-requests", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateStatus: (id: string, status: ExamRequest["status"]) =>
    request<ExamRequest>(`/api/exam-requests/${encodeURIComponent(id)}/status`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    }),
};
