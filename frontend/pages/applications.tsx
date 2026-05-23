import { BriefcaseBusiness, Heart, KanbanSquare } from "lucide-react";
import { useEffect, useState } from "react";
import { AuthGate } from "../components/AuthGate";
import { EmptyState } from "../components/EmptyState";
import { Layout } from "../components/Layout";
import { PageHeader } from "../components/PageHeader";
import { api } from "../lib/api";
import type { Application } from "../lib/types";

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void api.applications().then(setApplications).catch((error) => setMessage(error instanceof Error ? error.message : "Could not load applications."));
  }, []);

  return (
    <AuthGate>
      <Layout>
        <PageHeader
          title="Applications"
          eyebrow="Pipeline"
          icon={KanbanSquare}
          description="Move promising jobs from wishlist to applied, interviewing, offer, rejected, or archived."
        />
        {message && <p className="mt-4 rounded-md border border-mint bg-white px-4 py-3 text-sm font-medium text-moss shadow-soft">{message}</p>}
        <div className="mt-6 overflow-hidden rounded-md border border-stone-200 bg-white shadow-soft">
          {applications.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Heart}
                title="No tracked applications yet"
                description="Use the bookmark button on a job card to add it to this tracker."
              />
            </div>
          ) : (
          <table className="min-w-full divide-y divide-stone-200 text-sm">
            <thead className="bg-stone-50 text-left text-stone-600">
              <tr>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Applied</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {applications.map((application) => (
                <tr key={application.id} className="hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <BriefcaseBusiness className="h-4 w-4 text-moss" />
                      <span className="font-medium text-ink">{application.job.title}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-stone-600">{application.job.company}</td>
                  <td className="px-4 py-3">
                    <select
                      value={application.status}
                      onChange={async (event) => {
                        try {
                          await api.saveApplication(application.job.id, event.target.value, application.notes ?? "");
                          setApplications(await api.applications());
                        } catch (error) {
                          setMessage(error instanceof Error ? error.message : "Could not update application.");
                        }
                      }}
                    >
                      {["wishlist", "applied", "interviewing", "offer", "rejected", "archived"].map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-stone-600">{application.applied_at ? new Date(application.applied_at).toLocaleDateString() : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
        </div>
      </Layout>
    </AuthGate>
  );
}
