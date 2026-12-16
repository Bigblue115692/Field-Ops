import { formatAddress } from "../../utils/format.js";
import Button from "../common/Button.jsx";
import Icon from "../common/Icon.jsx";
import Modal from "../common/Modal.jsx";
import ReportDetail from "../serviceHistory/ReportDetail.jsx";

export default function ReportDetailModal({ report, location, technicianEmail, onClose, onEdit, onDelete }) {
  return (
    <Modal
      title="Service Report"
      onClose={onClose}
      size="lg"
      footer={
        <>
          <Button variant="danger" onClick={() => onDelete(report)}>
            <Icon name="trash" className="h-4 w-4" /> Delete
          </Button>
          <Button variant="secondary" onClick={() => onEdit(report)}>
            <Icon name="edit" className="h-4 w-4" /> Edit
          </Button>
        </>
      }
    >
      <ReportDetail report={report} technicianEmail={technicianEmail} address={formatAddress(location)} />
    </Modal>
  );
}
