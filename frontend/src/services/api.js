import axios from 'axios'

const TOKEN_KEY = 'evom_token'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
})

apiClient.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem(TOKEN_KEY)
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
    } catch {
      /* localStorage may be unavailable in sandboxed contexts; continue without token */
    }
    return config
  },
  (error) => Promise.reject(error),
)

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      try {
        localStorage.removeItem(TOKEN_KEY)
        const event = new CustomEvent('evom:unauthorized', { detail: error })
        window.dispatchEvent(event)
      } catch {
        /* ignore */
      }
    }
    return Promise.reject(error)
  },
)

export function extractApiMessage(error, fallback) {
  try {
    const data = error?.response?.data
    if (typeof data === 'string' && data) return data
    if (data && typeof data.message === 'string') return data.message
    if (data && typeof data.error === 'string') return data.error
    if (Array.isArray(data?.errors) && data.errors[0]?.message) return data.errors[0].message
  } catch {
    /* fall through */
  }
  return fallback
}

export const loginUser = (credentials) =>
  apiClient.post('/auth/login', credentials).then((res) => res.data)

export const registerUser = (userData) =>
  apiClient.post('/auth/register', userData).then((res) => res.data)

export const executeCode = async (codePayload) => {
  // Direct bypass to FastAPI AI Engine (Port 8000)
  const aiEnginecodePayload = {
    taskId: crypto.randomUUID(), 
    challengeId: "test-challenge-01",
    language: "PYTHON",
    submittedCode: codePayload.code
  };

  try {
    const response = await axios.post('http://localhost:8000/api/execute', aiEnginecodePayload);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export default apiClient
export { TOKEN_KEY }
