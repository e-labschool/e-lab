import Fig from "../../shared-mechanism/MechanismFigure.jsx";

// The figure is SHARED (src/engines/shared-mechanism): this wrapper only keeps the nucleophilic-substitution class name.
export default function MechanismFigure(props) { return <Fig className="ns-mech-svg" {...props} />; }
