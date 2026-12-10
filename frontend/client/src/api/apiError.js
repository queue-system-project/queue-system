export function getApiErrorMessage(data, fallback = "Something went wrong") {
    const detail = data?.detail;

    if (typeof detail === "string" && detail.trim()) {
        return detail;
    }

    if (Array.isArray(detail)) {
        const messages = detail.map(error => {
            const field = (error.loc || [])
                .filter(item => item !== "body")
                .join(".");

            return field
                ? `${field}: ${error.msg}`
                : error.msg;
        }).filter(Boolean);

        return messages.join("\n") || fallback;
    }

    return fallback;
}