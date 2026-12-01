import { allQuery, runQuery } from "./connection.js";

async function initializeDatabase(): Promise<void> {
  await runQuery("PRAGMA foreign_keys = ON");

  await runQuery(`CREATE TABLE IF NOT EXISTS Doctor (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    CRM TEXT NOT NULL UNIQUE,
    specialty TEXT NOT NULL,
    password TEXT,
    cpf TEXT,
    created DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await runQuery(`CREATE TABLE IF NOT EXISTS Pacient (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT,
    cpf TEXT,
    created DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await runQuery(`CREATE TABLE IF NOT EXISTS DoctorAddress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cep TEXT NOT NULL,
    rua TEXT NOT NULL,
    number INTEGER NOT NULL,
    bairro TEXT NOT NULL,
    fk_id TEXT NOT NULL,
    FOREIGN KEY (fk_id) REFERENCES Doctor(id) ON DELETE CASCADE
  )`);

  await runQuery(`CREATE TABLE IF NOT EXISTS PacientAddress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cep TEXT NOT NULL,
    rua TEXT NOT NULL,
    number INTEGER NOT NULL,
    bairro TEXT NOT NULL,
    fk_id TEXT NOT NULL,
    FOREIGN KEY (fk_id) REFERENCES Pacient(id) ON DELETE CASCADE
  )`);

  await runQuery(`CREATE TABLE IF NOT EXISTS Appointment (
    id TEXT PRIMARY KEY,
    date_time DATETIME NOT NULL,
    status TEXT NOT NULL DEFAULT 'agendada',
    type TEXT NOT NULL,
    symptoms TEXT NOT NULL,
    diagnosis TEXT,
    prescription TEXT,
    doctor_notes TEXT,
    prescription_details TEXT,
    specialty TEXT NOT NULL,
    doctor_id TEXT NOT NULL,
    doctor_name TEXT NOT NULL,
    pacient_id TEXT NOT NULL,
    created DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (doctor_id) REFERENCES Doctor(id),
    FOREIGN KEY (pacient_id) REFERENCES Pacient(id)
  )`);

  const appointmentColumns = await allQuery<{ name: string }>("PRAGMA table_info(Appointment)");
  if (!appointmentColumns.some((column) => column.name === "prescription_details")) {
    await runQuery("ALTER TABLE Appointment ADD COLUMN prescription_details TEXT");
  }

  await runQuery(`CREATE TABLE IF NOT EXISTS MedicationDoseLog (
    id TEXT PRIMARY KEY,
    appointment_id TEXT NOT NULL,
    medication_id TEXT NOT NULL,
    scheduled_at TEXT NOT NULL,
    taken INTEGER NOT NULL CHECK (taken IN (0, 1)),
    recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (appointment_id, medication_id, scheduled_at),
    FOREIGN KEY (appointment_id) REFERENCES Appointment(id) ON DELETE CASCADE
  )`);

  await runQuery(`CREATE TABLE IF NOT EXISTS ExamRequest (
    id TEXT PRIMARY KEY,
    appointment_id TEXT NOT NULL,
    doctor_id TEXT NOT NULL,
    pacient_id TEXT NOT NULL,
    exam_type TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
    created DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (appointment_id) REFERENCES Appointment(id) ON DELETE CASCADE,
    FOREIGN KEY (doctor_id) REFERENCES Doctor(id),
    FOREIGN KEY (pacient_id) REFERENCES Pacient(id)
  )`);

  console.log("SQLite pronto: tabelas verificadas e migrações aplicadas");
}

// O servidor aguarda esta Promise antes de aceitar requisições.
export const databaseReady = initializeDatabase();
