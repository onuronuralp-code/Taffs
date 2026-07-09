import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { doctors, assistants } from '../mockData/patients';
import { appointments } from '../mockData/appointments';
import { conversations as mockConversations } from '../mockData/conversations';

export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ baseUrl: 'http://localhost:8000' }),
  tagTypes: ['Conversations', 'Patients', 'Appointments', 'Dashboard'],
  endpoints: (builder) => ({
    /* ========== CONVERSATIONS ========== */
    getConversations: builder.query({
      queryFn: async (phone, _queryApi, _extraOptions, baseQuery) => {
        try {
          const result = await baseQuery({
            url: '/conversations',
            params: phone ? { phone } : undefined,
          });
          if (result.error) throw result.error;
          const response = result.data;
          if (!Array.isArray(response) || response.length === 0) {
            return { data: mockConversations };
          }
          return {
            data: response.map((c) => ({
              id: c.session_id,
              patientId: c.phone,
              patientName: c.patient_name || c.phone || 'Bilinmeyen Hasta',
              lastMessage: c.last_message?.text || '',
              lastMessageTime: c.last_seen || new Date().toISOString(),
              channel: 'web',
              patientType: c.treatments?.length > 0 ? 'mevcut' : 'potansiyel',
              actionNeeded: c.treatments?.length > 0 ? null : 'Takip gerekli',
              unread: false,
              isRisky: false,
            })),
          };
        } catch {
          // Backend unreachable — use mock data
          return { data: mockConversations };
        }
      },
      providesTags: ['Conversations'],
    }),

    getConversationById: builder.query({
      queryFn: async ({ sessionId, phone }, _queryApi, _extraOptions, baseQuery) => {
        // First check mock data
        const mockMatch = mockConversations.find((c) => c.id === sessionId);
        if (mockMatch) {
          return { data: mockMatch };
        }
        // Try backend
        try {
          const result = await baseQuery(`/conversations/${sessionId}`);
          if (result.error) throw result.error;
          const response = result.data;
          if (!response) return { data: null };
          return {
            data: {
              id: response.session_id,
              patientId: response.phone || phone || 'Unknown',
              patientName: response.patient_name || response.phone || phone || 'Bilinmeyen Hasta',
              lastMessage: response.messages?.[response.messages.length - 1]?.message || '',
              lastMessageTime: new Date().toISOString(),
              channel: 'web',
              patientType: 'potansiyel',
              lastDoctorNote: response.analysis?.doctor_note,
              messages: (response.messages || []).map((m, idx) => ({
                id: idx,
                sender: m.role === 'user' ? 'Hasta' : (m.role === 'assistant' ? 'Dental AI Bot' : 'Admin'),
                senderType: m.role === 'user' ? 'patient' : (m.role === 'assistant' ? 'ai' : 'staff'),
                channel: 'web',
                content: m.message,
                time: new Date().toISOString(),
              })),
              status: {
                lastPatientMessage: response.messages?.[response.messages.length - 1]?.message || '',
                aiSummary: response.analysis?.reason || 'AI Analizi yapılıyor...',
                expectedAction: response.analysis?.route || 'Yönlendirme bekleniyor',
              },
              analysis: response.analysis ? {
                category: response.analysis.category,
                intent: response.analysis.intent,
                flags: response.analysis.flags || [],
                route: response.analysis.route,
                confidence: response.analysis.confidence,
                reason: response.analysis.reason,
                doctor_note: response.analysis.doctor_note,
              } : null,
            },
          };
        } catch {
          return { data: null };
        }
      },
      providesTags: (result, error, { sessionId }) => [{ type: 'Conversations', id: sessionId }],
    }),

    sendMessage: builder.mutation({
      query: ({ conversationId, message, phone }) => ({
        url: '/chat',
        method: 'POST',
        body: {
          message,
          session_id: conversationId ? String(conversationId) : null,
          phone: phone || null,
        },
      }),
      invalidatesTags: ['Conversations'],
    }),

    /* ========== SESSIONS ACTIONS ========== */
    assignDoctor: builder.mutation({
      query: ({ sessionId, doctorName }) => ({
        url: `/sessions/${sessionId}/assign-doctor`,
        method: 'POST',
        body: { doctor_name: doctorName },
      }),
      invalidatesTags: (result, error, { sessionId }) => [
        { type: 'Conversations', id: sessionId },
        'Conversations',
      ],
    }),

    addDoctorNote: builder.mutation({
      query: ({ sessionId, note }) => ({
        url: `/sessions/${sessionId}/doctor-note`,
        method: 'POST',
        body: { note },
      }),
      invalidatesTags: (result, error, { sessionId }) => [
        { type: 'Conversations', id: sessionId },
        'Conversations',
      ],
    }),

    markConverted: builder.mutation({
      query: (sessionId) => ({
        url: `/sessions/${sessionId}/convert`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, sessionId) => [
        { type: 'Conversations', id: sessionId },
        'Conversations',
      ],
    }),

    closeSession: builder.mutation({
      query: (sessionId) => ({
        url: `/sessions/${sessionId}/close`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, sessionId) => [
        { type: 'Conversations', id: sessionId },
        'Conversations',
      ],
    }),

    markLost: builder.mutation({
      query: ({ sessionId, reason }) => ({
        url: `/sessions/${sessionId}/lost`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: (result, error, { sessionId }) => [
        { type: 'Conversations', id: sessionId },
        'Conversations',
      ],
    }),

    /* ========== PATIENTS ========== */
    getPatients: builder.query({
      query: () => '/patients',
      transformResponse: (response) => {
        if (!Array.isArray(response)) return [];
        return response.map((p, idx) => ({
          id: idx,
          name: p.name || p.phone || 'Hasta',
          phone: p.phone || '',
          email: p.email || '',
          age: p.age || 30,
          gender: p.gender || 'Belirtilmemiş',
          type: 'potansiyel',
          status: 'mevcut',
          lastVisit: p.last_seen || '',
          notes: '',
        }));
      },
      providesTags: ['Patients'],
    }),

    getPatientById: builder.query({
      query: (phone) => `/patients/${phone}`,
      transformResponse: (response) => {
        if (!response) return null;
        return {
          id: response.phone,
          name: response.phone || 'Hasta',
          phone: response.phone || '',
          email: '',
          age: 30,
          gender: 'Belirtilmemiş',
          type: 'potansiyel',
          status: 'mevcut',
          lastVisit: response.last_seen || '',
          notes: '',
        };
      },
      providesTags: (result, error, id) => [{ type: 'Patients', id }],
    }),

    /* ========== DASHBOARD ========== */
    getDashboardStats: builder.query({
      query: () => '/dashboard/stats',
      transformResponse: (response) => {
        if (!response) return null;
        return {
          totalPatients: response.total_patients || 0,
          todayAppointments: 0,
          openConversations: response.total_conversations || 0,
          riskyPatients: 0,
          weeklyNewPatients: 0,
          completedTreatments: 0,
          pendingFollowUps: 0,
          weeklyAppointments: [
            { day: 'Pzt', count: 0 },
            { day: 'Sal', count: 0 },
            { day: 'Çar', count: 0 },
            { day: 'Per', count: 0 },
            { day: 'Cum', count: 0 },
            { day: 'Cmt', count: 0 },
          ],
          treatmentDistribution: Object.entries(response.by_treatment || {}).map(([name, count]) => ({
            name,
            count: Number(count),
            percentage: 100,
          })),
          recentActivity: [],
        };
      },
      providesTags: ['Dashboard'],
    }),

    /* ========== MOCK APPOINTMENTS, DOCTORS, ASSISTANTS ========== */
    getAppointments: builder.query({
      queryFn: async () => {
        return { data: appointments };
      },
      providesTags: ['Appointments'],
    }),

    addAppointment: builder.mutation({
      queryFn: async (appointment) => {
        const newAppointment = {
          id: Date.now(),
          ...appointment,
          status: 'planlandı',
        };
        return { data: newAppointment };
      },
      invalidatesTags: ['Appointments'],
    }),

    getDoctors: builder.query({
      queryFn: async () => {
        return { data: doctors };
      },
    }),

    getAssistants: builder.query({
      queryFn: async () => {
        return { data: assistants };
      },
    }),
  }),
});

export const {
  useGetConversationsQuery,
  useGetConversationByIdQuery,
  useSendMessageMutation,
  useAssignDoctorMutation,
  useAddDoctorNoteMutation,
  useMarkConvertedMutation,
  useCloseSessionMutation,
  useMarkLostMutation,
  useGetPatientsQuery,
  useGetPatientByIdQuery,
  useGetAppointmentsQuery,
  useAddAppointmentMutation,
  useGetDashboardStatsQuery,
  useGetDoctorsQuery,
  useGetAssistantsQuery,
} = apiSlice;
