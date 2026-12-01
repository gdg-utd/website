"use client";

import { unstable_isUnrecognizedActionError } from "next/navigation";
import { useActionState, useId, useState } from "react";
import { useFormStatus } from "react-dom";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import {
  markOfficerApplicationNotSelected,
  publishApplicationDecision,
  publishStagedDecisions,
  releaseExpiredMenteeOffers,
  reopenApplication,
} from "./actions";

function usePublishAction(publish: (formData: FormData) => Promise<void>) {
  return useActionState(async (_needsReload: boolean, formData: FormData) => {
    try {
      await publish(formData);
      return false;
    } catch (error) {
      if (!unstable_isUnrecognizedActionError(error)) throw error;
      return true;
    }
  }, false);
}

function PublishReloadNotice() {
  return (
    <p className="auth-message auth-message-error" role="alert">
      The site was updated while this tab was open. Reload the page and confirm the publish again.
    </p>
  );
}

function PublishSubmitButton({
  ready = true,
  idleLabel,
  needsReload,
}: {
  ready?: boolean;
  idleLabel: string;
  needsReload: boolean;
}) {
  const { pending } = useFormStatus();

  if (needsReload) {
    return (
      <button type="button" className="confirmation-primary" onClick={() => window.location.reload()}>
        Reload page
      </button>
    );
  }

  return (
    <button className="confirmation-primary" disabled={!ready || pending}>
      {pending ? "Publishing…" : idleLabel}
    </button>
  );
}

function ActionSubmitButton({ idleLabel, pendingLabel, ready = true }: { idleLabel: string; pendingLabel: string; ready?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className="confirmation-primary" disabled={pending || !ready}>
      {pending ? pendingLabel : idleLabel}
    </button>
  );
}

export function ReopenApplicationButton({
  applicationId,
  applicantName,
  returnPosition,
}: {
  applicationId: number;
  applicantName: string;
  returnPosition?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [state, formAction] = useActionState(reopenApplication, { message: "" });
  const formId = useId();

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Reopen application
      </button>
      <ConfirmationDialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Reopen ${applicantName}’s application?`}
        description={(
          <>
            <p>
              This returns the application to draft and clears its decision and RSVP.
              {" "}{applicantName} can edit and resubmit while applications are open.
            </p>
            <p>Emails already sent cannot be recalled. No new email is sent when reopening; the reason appears on the applicant’s dashboard.</p>
          </>
        )}
        actions={(
          <>
            <button type="button" className="confirmation-cancel" onClick={() => setOpen(false)} autoFocus>
              Cancel
            </button>
            <form id={formId} action={formAction}>
              <input type="hidden" name="applicationId" value={applicationId} />
              <input type="hidden" name="returnPosition" value={returnPosition ?? ""} />
              <ActionSubmitButton idleLabel="Reopen application" pendingLabel="Reopening…" ready={reason.trim().length > 0} />
            </form>
          </>
        )}
      >
        <label className="confirmation-phrase-field">
          <span>Reason for reopening</span>
          <textarea
            form={formId}
            name="reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            required
            maxLength={2000}
            rows={4}
            aria-describedby={`${formId}-help`}
          />
          <small id={`${formId}-help`}>Tell the applicant what to correct. This message is visible to them.</small>
        </label>
        {state.message && <p className="auth-message auth-message-error" role="alert">{state.message}</p>}
      </ConfirmationDialog>
    </>
  );
}

export function PublishApplicationDecisionButton({
  applicationId,
  applicantName,
  decision,
  disabled,
  returnPosition,
}: {
  applicationId: number;
  applicantName: string;
  decision: "accepted" | "rejected" | undefined;
  disabled: boolean;
  returnPosition?: string;
}) {
  const [open, setOpen] = useState(false);
  const [needsReload, formAction] = usePublishAction(publishApplicationDecision);
  const decisionLabel = decision === "accepted" ? "acceptance" : "not selected";

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Publish this decision
      </button>
      <ConfirmationDialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Publish ${decisionLabel} decision?`}
        description={(
          <p>
            This will make the decision visible to {applicantName} and request their decision email immediately. This action cannot be undone.
          </p>
        )}
        actions={(
          <>
            <button type="button" className="confirmation-cancel" onClick={() => setOpen(false)} autoFocus>
              Cancel
            </button>
            <form action={formAction}>
              <input type="hidden" name="applicationId" value={applicationId} />
              <input type="hidden" name="returnPosition" value={returnPosition ?? ""} />
              <PublishSubmitButton needsReload={needsReload} idleLabel="Publish decision" />
            </form>
          </>
        )}
      >
        {needsReload && <PublishReloadNotice />}
      </ConfirmationDialog>
    </>
  );
}

export function PublishOpeningDecisionsButton({
  openingSlug,
  openingTitle,
  confirmationPhrase,
  stagedCount,
}: {
  openingSlug: string;
  openingTitle: string;
  confirmationPhrase: string;
  stagedCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [needsReload, formAction] = usePublishAction(publishStagedDecisions);
  const matches = confirmation === confirmationPhrase;

  function close() {
    setOpen(false);
    setConfirmation("");
  }

  return (
    <>
      <button
        className="admin-publish-all"
        type="button"
        disabled={stagedCount === 0}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Publish staged decisions <span>{stagedCount}</span>
      </button>
      <ConfirmationDialog
        open={open}
        onClose={close}
        title={`Publish decisions for ${openingTitle}?`}
        description={(
          <>
            <p>
              This will publish {stagedCount} staged decision{stagedCount === 1 ? "" : "s"} for this opening and request applicant emails immediately.
            </p>
            <p>Other openings will not be changed. Search and decision filters do not limit this action.</p>
          </>
        )}
        actions={(
          <>
            <button type="button" className="confirmation-cancel" onClick={close}>
              Cancel
            </button>
            <form action={formAction}>
              <input type="hidden" name="openingSlug" value={openingSlug} />
              <input type="hidden" name="confirmation" value={confirmation} />
              <PublishSubmitButton needsReload={needsReload} ready={matches} idleLabel={`Publish ${stagedCount} decision${stagedCount === 1 ? "" : "s"}`} />
            </form>
          </>
        )}
      >
        <label className="confirmation-phrase-field">
          <span>Type <strong>{confirmationPhrase}</strong> to continue</span>
          <input
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            autoFocus
          />
        </label>
        {needsReload && <PublishReloadNotice />}
      </ConfirmationDialog>
    </>
  );
}

export function ReleaseExpiredOffersButton({
  openingId,
  expiredCount,
}: {
  openingId: number;
  expiredCount: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="admin-release-expired"
        type="button"
        disabled={expiredCount === 0}
        onClick={() => setOpen(true)}
      >
        Release all expired offers <span>{expiredCount}</span>
      </button>
      <ConfirmationDialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Release ${expiredCount} expired offer${expiredCount === 1 ? "" : "s"}?`}
        description={(
          <p>
            These applicants did not respond within 72 hours. Their dashboard status will change to not selected, each will receive the RSVP-expiry email, and the same number of spots can be offered in the next round. This includes all expired offers for this opening; search and decision filters do not limit this action.
          </p>
        )}
        actions={(
          <>
            <button type="button" className="confirmation-cancel" onClick={() => setOpen(false)}>Cancel</button>
            <form action={releaseExpiredMenteeOffers}>
              <input type="hidden" name="openingId" value={openingId} />
              <input type="hidden" name="openingSlug" value="sprint-mentee" />
              <ActionSubmitButton idleLabel="Release expired offers" pendingLabel="Releasing…" />
            </form>
          </>
        )}
      />
    </>
  );
}

export function MarkOfficerNotSelectedButton({
  applicationId,
  applicantName,
  returnPosition,
}: {
  applicationId: number;
  applicantName: string;
  returnPosition?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="admin-interview-outcome" onClick={() => setOpen(true)}>
        Mark not selected after interview
      </button>
      <ConfirmationDialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Mark ${applicantName} as not selected?`}
        description={(
          <>
            <p>This updates the applicant’s dashboard from selected to not selected.</p>
            <p><strong>No email will be sent.</strong> Send the personal interview follow-up before changing the status here.</p>
          </>
        )}
        actions={(
          <>
            <button type="button" className="confirmation-cancel" onClick={() => setOpen(false)}>Cancel</button>
            <form action={markOfficerApplicationNotSelected}>
              <input type="hidden" name="applicationId" value={applicationId} />
              <input type="hidden" name="returnPosition" value={returnPosition ?? ""} />
              <ActionSubmitButton idleLabel="Mark not selected" pendingLabel="Updating…" />
            </form>
          </>
        )}
      />
    </>
  );
}
