// Shares the authenticated request format used by GATHR's opt-in Gemini tools.
// This helper sends only the caller-provided task payload and does not store it.
import axios from "axios";

export default async function geminiRequest(token, task, payload) {
    const response = await axios.post(
        `${process.env.REACT_APP_SERVER}/ai/${task}`,
        payload,
        { headers: { Authorization: `GATHR ${token}` } },
    );
    return response.data;
}
