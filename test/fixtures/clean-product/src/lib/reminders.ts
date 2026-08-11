export function approvalReminder(clientName: string, conceptName: string) {
  return {
    subject: `${conceptName} is waiting for your approval`,
    body: `Hi ${clientName}, approve or request changes today so the project can keep moving.`,
  };
}
