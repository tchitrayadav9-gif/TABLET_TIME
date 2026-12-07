import { CaregiverLink } from '../models/CaregiverLink.js';
import { Notification } from '../models/Notification.js';
import { Appointment } from '../models/Appointment.js';

export async function notifyLinkedCaregivers({
  patient,
  type,
  title,
  message,
  metadata = {},
  dedupePrefix = '',
}) {
  const links = await CaregiverLink.find({
    patientId: patient._id,
    status: 'active',
  }).select('caregiverId');

  if (!links.length) return [];

  const created = [];
  for (const link of links) {
    const dedupeKey = dedupePrefix ? `${dedupePrefix}:${link.caregiverId}` : undefined;
    if (dedupeKey) {
      const result = await Notification.updateOne(
        { dedupeKey },
        {
          $setOnInsert: {
            recipientId: link.caregiverId,
            recipientRole: 'caregiver',
            patientId: patient._id,
            type,
            title,
            message,
            metadata,
            dedupeKey,
            deliveryStatus: 'delivered',
          },
        },
        { upsert: true }
      );
      if (result.upsertedCount > 0) created.push(dedupeKey);
    } else {
      const doc = await Notification.create({
        recipientId: link.caregiverId,
        recipientRole: 'caregiver',
        patientId: patient._id,
        type,
        title,
        message,
        metadata,
        deliveryStatus: 'delivered',
      });
      created.push(doc);
    }
  }

  return created;
}

export async function syncApproachingAppointmentsForPatient(patient) {
  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const approaching = await Appointment.find({
    patientId: patient._id,
    status: 'upcoming',
    appointmentAt: { $gte: now, $lte: in24Hours },
  });

  for (const appt of approaching) {
    await notifyLinkedCaregivers({
      patient,
      type: 'appointment_approaching',
      title: `Upcoming Appointment: ${patient.name}`,
      message: `${patient.name} has an appointment with ${appt.doctorName} at ${appt.hospital} on ${appt.date} at ${appt.time}.`,
      metadata: { appointmentId: appt._id, date: appt.date, time: appt.time },
      dedupePrefix: `appt_24h:${appt._id}`,
    });
  }
}
