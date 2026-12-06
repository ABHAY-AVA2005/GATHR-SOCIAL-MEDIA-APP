// Sends authenticated requests to GATHR's server-side Gemini endpoints.
// Keeping API calls here ensures every AI feature uses the same headers and server URL.
import axios from "axios";

export default async function geminiRequest<T = Record<string, unknown>>(
  token: string | null,
  task: string,
  payload: Record<string, unknown>
): Promise<T> {
  const response = await axios.post<T>(
    `${process.env.REACT_APP_SERVER}/ai/${task}`,
    payload,
    {
      headers: { Authorization: `GATHR ${token || ""}` },
      withCredentials: true,
    }
  );
  return response.data;
}
