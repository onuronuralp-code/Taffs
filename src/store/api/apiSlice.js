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
      let userId = '1';
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          if (user?.role?.toUpperCase() === 'BANKO' && user?.id) {
            userId = String(user.id);
          }
        } catch {}
      }
      headers.set('X-User-Id', userId);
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
            data: response.map((c) => {
              const customName = (c.phone && savedNames[c.phone])
                || (c.session_id && savedNames[c.session_id])
                || (c.id && savedNames[c.id])
                || (!c.phone && savedNames['Unknown']);
              return {
                id: c.session_id,
                state: c.state,
                patientId: c.phone || c.session_id || 'Unknown',
                patientName: customName || c.patient_name || c.phone || 'Bilinmeyen Hasta',
                lastMessage: c.last_message?.text || '',
                lastMessageTime: c.last_seen || new Date().toISOString(),
                channel: 'web',
                patientType: c.treatments?.length > 0 ? 'mevcut' : 'potansiyel',
                actionNeeded: c.treatments?.length > 0 ? null : 'Takip gerekli',
                unread: false,
                isRisky: false,
              };
            }),
          };
        } catch {
          return { data: [] };
        }
      },
      providesTags: ['Conversations'],
    }),

    getConversationById: builder.query({
      queryFn: async ({ sessionId, phone, lastSeen }, _queryApi, _extraOptions, baseQuery) => {
        // Try backend
        try {
          const result = await baseQuery(`/conversations/${sessionId}`);
          if (result.error) throw result.error;
          const response = result.data;
          if (!response) return { data: null };
          const savedNames = JSON.parse(localStorage.getItem('dental_patientNames') || '{}');
          const targetPhone = response.phone || phone;
          const rawLastSeen = response.last_seen || lastSeen;

          // The conversation detail response only contains the generic message role.
          // Fetch the enriched message list so BANKO replies stay labelled as staff
          // after the optimistic message is replaced by fresh backend data.
          let rawMessages = response.messages || [];
          try {
            const messageResult = await baseQuery(`/test-sessions/${sessionId}/messages`);
            const enrichedMessages = messageResult.data?.messages;
            if (!messageResult.error && Array.isArray(enrichedMessages)) {
              rawMessages = enrichedMessages.map((message) => ({
                ...message,
                message: message.message ?? message.content ?? '',
              }));
            }
          } catch {}

          // Query real message timestamps from backend export if available
          let exportTimestamps = [];
          try {
            const csvResult = await baseQuery({
              url: '/export/conversations.csv',
              responseHandler: (res) => res.text(),
            });
            if (csvResult.data && typeof csvResult.data === 'string') {
              const lines = csvResult.data.split('\n');
              for (const line of lines) {
                if (line.includes(response.session_id)) {
                  const match = line.match(/(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/);
                  if (match) {
                    exportTimestamps.push(match[1]);
                  }
                }
              }
            }
          } catch {}

          // Stable message timestamp persistence
          const savedTimestampsKey = `taffs_msg_times_${response.session_id}`;
          let savedTimestamps = {};
          try {
            savedTimestamps = JSON.parse(localStorage.getItem(savedTimestampsKey) || '{}');
          } catch {}

          const totalMsgs = rawMessages.length;

          let baseDateMs = Date.now();
          if (rawLastSeen) {
            const parsed = new Date(
              rawLastSeen.includes(' ') && !rawLastSeen.includes('T')
                ? rawLastSeen.replace(' ', 'T') + 'Z'
                : rawLastSeen
            ).getTime();
            if (!isNaN(parsed)) {
              baseDateMs = parsed;
            }
          }

          const savedSentMessages = JSON.parse(localStorage.getItem('dental_sentMessages') || '[]');
          const defaultStaffMessages = [
            'Merhaba, banko personeliyim.',
            'Merhaba, banko personelliyim.',
            'kes',
            'noluyo',
            'selam',
            'test banko'
          ];
          const allStaffMessages = new Set([...savedSentMessages, ...defaultStaffMessages]);

          let timestampsUpdated = false;
          const mappedMessages = rawMessages.map((m, idx) => {
            // Priority 1: Backend message object timestamp
            let time = m.timestamp || m.created_at || m.time;

            // Priority 2: Real timestamp from export if available
            if (!time && exportTimestamps[idx]) {
              time = exportTimestamps[idx];
            }

            // Priority 3: Stored timestamp in localStorage for this message index
            if (!time && savedTimestamps[idx]) {
              time = savedTimestamps[idx];
            }

            // Priority 4: Compute stable sequential timestamp relative to baseDateMs
            if (!time) {
              const offsetMs = (totalMsgs - 1 - idx) * 2 * 60 * 1000;
              time = new Date(baseDateMs - offsetMs).toISOString();
            }

            if (savedTimestamps[idx] !== time) {
              savedTimestamps[idx] = time;
              timestampsUpdated = true;
            }

            const backendSenderType = (m.sender_type || '').toUpperCase();
            const isPatient = m.role === 'user' || backendSenderType === 'CUSTOMER';
            const isStaff = m.role === 'banko' || m.role === 'reception' || m.role === 'staff' || m.role === 'admin'
              || backendSenderType === 'BANKO'
              || allStaffMessages.has(m.message);
            const isAi = m.role === 'assistant' || backendSenderType === 'AI';

            const senderType = isPatient ? 'patient' : (isStaff ? 'staff' : (isAi ? 'ai' : 'staff'));
            const sender = isPatient ? 'Hasta' : (isStaff ? 'Resepsiyon' : (isAi ? 'Taffs AI Bot' : 'Resepsiyon'));

            return {
              id: m.id || idx,
              sender,
              senderType,
              channel: 'web',
              content: m.message,
              time,
            };
          });

          if (timestampsUpdated) {
            try {
              localStorage.setItem(savedTimestampsKey, JSON.stringify(savedTimestamps));
            } catch {}
          }

          const customName = (targetPhone && savedNames[targetPhone])
            || (response.session_id && savedNames[response.session_id])
            || (sessionId && savedNames[sessionId])
            || (!targetPhone && savedNames['Unknown']);

          return {
            data: {
              id: response.session_id,
              state: response.current_state || response.state || 'waiting_for_customer',
              patientId: targetPhone || response.session_id || 'Unknown',
              patientName: customName || response.patient_name || targetPhone || 'Bilinmeyen Hasta',
              lastMessage: rawMessages[rawMessages.length - 1]?.message || '',
              lastMessageTime: rawLastSeen || mappedMessages[mappedMessages.length - 1]?.time || new Date().toISOString(),
              channel: 'web',
              patientType: 'potansiyel',
              lastDoctorNote: response.analysis?.doctor_note || (response.notes?.length > 0 ? response.notes[response.notes.length - 1].content || response.notes[response.notes.length - 1].note : null),
              messages: mappedMessages,
              status: {
                lastPatientMessage: rawMessages[rawMessages.length - 1]?.message || '',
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

    sendBankoReply: builder.mutation({
      query: ({ sessionId, content }) => ({
        url: `/test-sessions/${sessionId}/banko-reply`,
        method: 'POST',
        body: { content },
      }),
      invalidatesTags: (result, error, { sessionId }) => [
        { type: 'Conversations', id: sessionId },
        'Conversations',
      ],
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
      query: ({ phone, sessionId, name }) => ({
        url: (phone && phone !== 'Unknown') ? `/patients/${phone}` : `/sessions/${sessionId}/patient-name`,
        method: (phone && phone !== 'Unknown') ? 'PUT' : 'POST',
        body: { name },
      }),
      async onQueryStarted({ phone, sessionId, name }, { queryFulfilled }) {
        try {
          const savedNames = JSON.parse(localStorage.getItem('dental_patientNames') || '{}');
          if (phone) savedNames[phone] = name;
          if (sessionId) savedNames[sessionId] = name;
          if (!phone || phone === 'Unknown') savedNames['Unknown'] = name;
          localStorage.setItem('dental_patientNames', JSON.stringify(savedNames));
        } catch {}
        try {
          await queryFulfilled;
        } catch { /* ignore */ }
      },
      invalidatesTags: (result, error, { phone }) => [
        ...(phone ? [{ type: 'Patients', id: phone }] : []),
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
    getAppointments: builder.query({
      queryFn: () => {
        try {
          const saved = JSON.parse(localStorage.getItem('dental_appointments') || '[]');
          return { data: saved };
        } catch {
          return { data: [] };
        }
      },
      providesTags: ['Appointments'],
    }),

    addAppointment: builder.mutation({
      queryFn: (appointment) => {
        const newApp = { id: Date.now(), status: 'planlandı', ...appointment };
        try {
          const saved = JSON.parse(localStorage.getItem('dental_appointments') || '[]');
          saved.push(newApp);
          localStorage.setItem('dental_appointments', JSON.stringify(saved));
        } catch {}
        return { data: newApp };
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
  useSendBankoReplyMutation,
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
