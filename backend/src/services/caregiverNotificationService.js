import { Appointment } from '../models/Appointment.js';
import { getDateStringInTimezone, shiftDateStr } from '../utils/dateTimezone.js';
import { notifyLinkedCaregivers } from './notificationService.js';

export { notifyLinkedCaregivers };

export async function syncApproachingAppointmentsForPatient(patient) {
  const tz = patient.timezone || 'Asia/Kolkata';
  const todayStr = getDateStringInTimezone(new Date(), tz);
  const tomorrowStr = shiftDateStr(todayStr, 1);

  const upcoming = await Appointment.find({
    patientId: patient._id,
    status: 'upcoming',
    date: { $in: [todayStr, tomorrowStr] },
  });

  const now = new Date();

  for (const appt of upcoming) {
    if (appt.date === tomorrowStr) {
      await notifyLinkedCaregivers({
        patient,
        type: 'appointment_day_before',
        title: `Tomorrow's Appointment: ${patient.name}`,
        message: `${patient.name} has an appointment tomorrow with ${appt.doctorName} at ${appt.hospital} (${appt.time}).`,
        metadata: { appointmentId: appt._id, date: appt.date, time: appt.time },
        dedupePrefix: `appt_day_before:${appt._id}`,
      });
    } else if (appt.date === todayStr && appt.appointmentAt >= now) {
      await notifyLinkedCaregivers({
        patient,
        type: 'appointment_same_day',
        title: `Today's Appointment: ${patient.name}`,
        message: `${patient.name} has an appointment today with ${appt.doctorName} at ${appt.hospital} at ${appt.time}.`,
        metadata: { appointmentId: appt._id, date: appt.date, time: appt.time },
        dedupePrefix: `appt_same_day:${appt._id}`,
      });
    }
  }
}
