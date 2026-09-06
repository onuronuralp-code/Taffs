import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ 
    baseUrl: '/api',
    prepareHeaders: (headers) => {
      const token = localStorage.getItem('dental_token');
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const userStr = localStorage.getItem('dental_user');
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          if (user?.id) {
            headers.set('X-User-Id', String(user.id));
          }
        } catch {}
      }
      return headers;
    },
  }),
  tagTypes: [
    'Conversations',
    'Patients',
    'Appointments',
    'Dashboard',
    'Sessions',
    'RiskySessions',
    'Knowledge',
    'Users',
    'InternalNotes',
    'RoleLabels',
    'Metrics',
  ],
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
            return { data: [] };
          }
          const savedNames = JSON.parse(localStorage.getItem('dental_patientNames') || '{}');
          return {
            data: response.map((c) => ({
              id: c.session_id,
              state: c.state,
              patientId: c.phone,
              patientName: (c.phone && savedNames[c.phone]) || c.patient_name || c.phone || 'Bilinmeyen Hasta',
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
          return { data: [] };
        }
      },
      providesTags: ['Conversations'],
    }),

    getConversationById: builder.query({
      queryFn: async ({ sessionId, phone }, _queryApi, _extraOptions, baseQuery) => {
        // Try backend
        try {
          const result = await baseQuery(`/conversations/${sessionId}`);
          if (result.error) throw result.error;
          const response = result.data;
          if (!response) return { data: null };
          const savedNames = JSON.parse(localStorage.getItem('dental_patientNames') || '{}');
          const targetPhone = response.phone || phone;
          return {
            data: {
              id: response.session_id,
              patientId: targetPhone || 'Unknown',
              patientName: (targetPhone && savedNames[targetPhone]) || response.patient_name || targetPhone || 'Bilinmeyen Hasta',
              lastMessage: response.messages?.[response.messages.length - 1]?.message || '',
              lastMessageTime: new Date().toISOString(),
              channel: 'web',
              patientType: 'potansiyel',
              lastDoctorNote: response.analysis?.doctor_note || (response.notes?.length > 0 ? response.notes[response.notes.length - 1].content || response.notes[response.notes.length - 1].note : null),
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
        url: `/sessions/${sessionId}/notes`,
        method: 'POST',
        body: { note },
      }),
      async onQueryStarted({ sessionId, note }, { dispatch, queryFulfilled }) {
        // Optimistic update for getConversationById
        // We might not know the phone here, but RTK Query allows updating if we know the cache key
        const patchResult = dispatch(
          apiSlice.util.updateQueryData('getConversationById', { sessionId }, (draft) => {
            if (draft) {
              draft.lastDoctorNote = note;
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
      invalidatesTags: (result, error, { sessionId }) => [
        { type: 'Conversations', id: sessionId },
        'Conversations',
      ],
    }),

    getConversationSummary: builder.query({
      query: (sessionId) => `/conversations/${sessionId}/summary`,
      providesTags: (result, error, sessionId) => [{ type: 'Conversations', id: `SUMMARY_${sessionId}` }],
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
        const savedNames = JSON.parse(localStorage.getItem('dental_patientNames') || '{}');
        return response.map((p, idx) => ({
          id: idx,
          name: (p.phone && savedNames[p.phone]) || p.name || p.phone || 'Hasta',
          phone: p.phone || '',
          email: p.email || '',
          age: p.age || 30,
          gender: p.gender || 'Belirtilmemiş',
          type: 'potansiyel',
          status: 'mevcut',
          lastVisit: p.last_seen || '',
          notes: '',
          treatments: p.treatments || [],
        }));
      },
      providesTags: ['Patients'],
    }),

    getPatientById: builder.query({
      query: (phone) => `/patients/${phone}`,
      transformResponse: (response, meta, arg) => {
        if (!response) return null;
        const targetPhone = response.phone || arg;
        const savedNames = JSON.parse(localStorage.getItem('dental_patientNames') || '{}');
        return {
          id: targetPhone,
          name: (targetPhone && savedNames[targetPhone]) || response.name || targetPhone || 'Hasta',
          phone: targetPhone || '',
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

    updatePatientName: builder.mutation({
      query: ({ phone, name }) => ({
        url: `/patients/${phone}`,
        method: 'PUT',
        body: { name },
      }),
      async onQueryStarted({ phone, name }, { queryFulfilled }) {
        try {
          const savedNames = JSON.parse(localStorage.getItem('dental_patientNames') || '{}');
          savedNames[phone] = name;
          localStorage.setItem('dental_patientNames', JSON.stringify(savedNames));
        } catch {}
        try {
          await queryFulfilled;
        } catch { /* ignore */ }
      },
      invalidatesTags: (result, error, { phone }) => [
        { type: 'Patients', id: phone },
        'Patients',
        'Conversations',
      ],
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

    /* ========== APPOINTMENTS, DOCTORS, ASSISTANTS ========== */
    // Backend'de bu endpointler olmadığı için 404 almamak adına boş veri dönüyoruz.
    getAppointments: builder.query({
      queryFn: () => ({ data: [] }),
      providesTags: ['Appointments'],
    }),

    addAppointment: builder.mutation({
      queryFn: (appointment) => {
        return { data: { id: Date.now(), ...appointment, status: 'planlandı' } };
      },
      async onQueryStarted(appointment, { dispatch, queryFulfilled }) {
        try {
          const { data: newAppointment } = await queryFulfilled;
          dispatch(
            apiSlice.util.updateQueryData('getAppointments', undefined, (draft) => {
              draft.push(newAppointment);
            })
          );
        } catch {}
      },
    }),

    getDoctors: builder.query({
      queryFn: () => ({ data: [] }),
    }),

    getAssistants: builder.query({
      queryFn: () => ({ data: [] }),
    }),

    /* ========== AUTH ========== */
    loginUser: builder.mutation({
      query: ({ email, password }) => ({
        url: '/auth/login',
        method: 'POST',
        body: { email, password },
      }),
    }),

    registerUser: builder.mutation({
      query: ({ name, email, password, clinic_name }) => ({
        url: '/auth/register',
        method: 'POST',
        body: { name, email, password, clinic_name },
      }),
    }),

    /* ========== SESSIONS & OPERATIONS ========== */
    getSessions: builder.query({
      query: (params) => ({
        url: '/sessions',
        params: params || undefined,
      }),
      providesTags: ['Sessions'],
    }),

    getSessionById: builder.query({
      query: (sessionId) => `/sessions/${sessionId}`,
      providesTags: (result, error, sessionId) => [{ type: 'Sessions', id: sessionId }],
    }),

    getRiskySessions: builder.query({
      query: () => '/sessions/risky',
      providesTags: ['RiskySessions'],
    }),

    refreshRiskySessions: builder.mutation({
      query: (hours = 24) => ({
        url: `/sessions/risky/refresh?hours=${hours}`,
        method: 'POST',
      }),
      invalidatesTags: ['RiskySessions', 'Sessions', 'Dashboard'],
    }),

    getSessionConfig: builder.query({
      query: () => '/sessions/config',
    }),

    getBankoConversionMetrics: builder.query({
      query: () => '/sessions/metrics/banko-conversions',
      providesTags: ['Metrics'],
    }),

    mentionUser: builder.mutation({
      query: ({ sessionId, userId }) => ({
        url: `/sessions/${sessionId}/mentions`,
        method: 'POST',
        body: { user_id: userId },
      }),
      invalidatesTags: (result, error, { sessionId }) => [{ type: 'Sessions', id: sessionId }],
    }),

    /* ========== PATIENT ATTACHMENTS ========== */
    uploadSessionImage: builder.mutation({
      query: ({ sessionId, formData }) => ({
        url: `/sessions/${sessionId}/images`,
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: (result, error, { sessionId }) => [
        { type: 'Conversations', id: sessionId },
        { type: 'Sessions', id: sessionId },
      ],
    }),

    /* ========== INTERNAL NOTES ========== */
    getInternalNotes: builder.query({
      query: (conversationId) => `/conversations/${conversationId}/internal-notes`,
      providesTags: (result, error, conversationId) => [{ type: 'InternalNotes', id: conversationId }],
    }),

    createInternalNote: builder.mutation({
      query: ({ conversationId, content }) => ({
        url: `/conversations/${conversationId}/internal-notes`,
        method: 'POST',
        body: { content },
      }),
      invalidatesTags: (result, error, { conversationId }) => [{ type: 'InternalNotes', id: conversationId }],
    }),

    updateInternalNote: builder.mutation({
      query: ({ conversationId, noteId, content }) => ({
        url: `/conversations/${conversationId}/internal-notes/${noteId}`,
        method: 'PATCH',
        body: { content },
      }),
      invalidatesTags: (result, error, { conversationId }) => [{ type: 'InternalNotes', id: conversationId }],
    }),

    deleteInternalNote: builder.mutation({
      query: ({ conversationId, noteId }) => ({
        url: `/conversations/${conversationId}/internal-notes/${noteId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, { conversationId }) => [{ type: 'InternalNotes', id: conversationId }],
    }),

    /* ========== SETTINGS & KNOWLEDGE ========== */
    getKnowledgeDocuments: builder.query({
      query: () => '/settings/knowledge',
      transformResponse: (response) => response?.documents || [],
      providesTags: ['Knowledge'],
    }),

    uploadKnowledgeDocument: builder.mutation({
      query: (formData) => ({
        url: '/settings/knowledge',
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: ['Knowledge'],
    }),

    deleteKnowledgeDocument: builder.mutation({
      query: (documentId) => ({
        url: `/settings/knowledge/${documentId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Knowledge'],
    }),

    getRoleLabels: builder.query({
      query: () => '/clinics/current/settings/role-labels',
      providesTags: ['RoleLabels'],
    }),

    updateRoleLabels: builder.mutation({
      query: (roleLabels) => ({
        url: '/clinics/current/settings/role-labels',
        method: 'PATCH',
        body: roleLabels,
      }),
      invalidatesTags: ['RoleLabels'],
    }),

    /* ========== USER MANAGEMENT ========== */
    getUsers: builder.query({
      query: () => '/users',
      providesTags: ['Users'],
    }),

    createUser: builder.mutation({
      query: (userData) => ({
        url: '/users',
        method: 'POST',
        body: userData,
      }),
      invalidatesTags: ['Users'],
    }),

    updateUser: builder.mutation({
      query: ({ id, ...patch }) => ({
        url: `/users/${id}`,
        method: 'PATCH',
        body: patch,
      }),
      invalidatesTags: ['Users'],
    }),

    deleteUser: builder.mutation({
      query: (id) => ({
        url: `/users/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Users'],
    }),
  }),
});

export const {
  useGetConversationsQuery,
  useGetConversationByIdQuery,
  useGetConversationSummaryQuery,
  useSendMessageMutation,
  useAssignDoctorMutation,
  useAddDoctorNoteMutation,
  useMarkConvertedMutation,
  useCloseSessionMutation,
  useMarkLostMutation,
  useGetPatientsQuery,
  useGetPatientByIdQuery,
  useUpdatePatientNameMutation,
  useGetAppointmentsQuery,
  useAddAppointmentMutation,
  useGetDashboardStatsQuery,
  useGetDoctorsQuery,
  useGetAssistantsQuery,
  useLoginUserMutation,
  useRegisterUserMutation,
  useGetSessionsQuery,
  useGetSessionByIdQuery,
  useGetRiskySessionsQuery,
  useRefreshRiskySessionsMutation,
  useGetSessionConfigQuery,
  useGetBankoConversionMetricsQuery,
  useMentionUserMutation,
  useUploadSessionImageMutation,
  useGetInternalNotesQuery,
  useCreateInternalNoteMutation,
  useUpdateInternalNoteMutation,
  useDeleteInternalNoteMutation,
  useGetKnowledgeDocumentsQuery,
  useUploadKnowledgeDocumentMutation,
  useDeleteKnowledgeDocumentMutation,
  useGetRoleLabelsQuery,
  useUpdateRoleLabelsMutation,
  useGetUsersQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,
} = apiSlice;
