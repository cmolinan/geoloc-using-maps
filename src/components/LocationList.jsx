import { useRef, useEffect, useState } from 'react';
import { List, Button, Input, Radio, Modal, Form, Space, Tooltip } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, EnvironmentOutlined, ReloadOutlined } from '@ant-design/icons';

const LocationList = ({
  title,
  locations,
  type,
  onAdd,
  onUpdate,
  onDelete,
  onSelect,
  selectedKey,
  maxItems,
  isApiLoaded,
  onRefreshCurrentLocation
}) => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [form] = Form.useForm();
  const autocompleteInput = useRef(null);
  const autocomplete = useRef(null);

  useEffect(() => {
    if (isApiLoaded && isModalVisible && autocompleteInput.current) {
      autocomplete.current = new window.google.maps.places.Autocomplete(
        autocompleteInput.current.input,
        {
          fields: ["address_components", "geometry", "icon", "name", "formatted_address"],
          types: ["address"],
        }
      );
      autocomplete.current.addListener("place_changed", () => {
        const place = autocomplete.current.getPlace();
        form.setFieldsValue({ address: place.formatted_address });
      });
    }
  }, [isApiLoaded, isModalVisible]);

  const showModal = (location = null) => {
    setEditingLocation(location);
    form.setFieldsValue({
      address: location ? location.address : '',
    });
    setIsModalVisible(true);
  };

  const handleCancel = () => {
    setIsModalVisible(false);
    setEditingLocation(null);
    form.resetFields();
  };

  const handleOk = () => {
    form.validateFields().then((values) => {
      if (editingLocation) {
        onUpdate(editingLocation.key, values.address);
      } else {
        onAdd(values.address);
      }
      handleCancel();
    }).catch(info => {
      console.log('Validate Failed:', info);
    });
  };

  const renderItem = (item) => {
    // For current location, show different buttons
    if (item.key === 'current_location') {
      return (
        <List.Item className="location-item">
          <Radio value={item.key}>
            <EnvironmentOutlined />
            <span className="location-text">{item.address}</span>
          </Radio>
          <Tooltip title="Refrescar ubicación actual">
            <Button
              icon={<ReloadOutlined />}
              onClick={onRefreshCurrentLocation}
              type="text"
            />
          </Tooltip>
        </List.Item>
      );
    }

    // For saved origins and destinations
    return (
      <List.Item className="location-item">
        <Space>
          {type === 'origin' ? <Radio value={item.key}>{item.address}</Radio> : <strong>{item.address}</strong>}
          {item.duration && (
            <div className="result-text">
              <p>Normal: {item.duration.text}</p>
              <p className={item.trafficClassName}>Con Tráfico: {item.durationInTraffic.text}</p>
            </div>
          )}
        </Space>
        <Space className="location-actions">
          <Tooltip title="Editar">
            <Button icon={<EditOutlined />} onClick={() => showModal(item)} size="small" />
          </Tooltip>
          <Tooltip title="Eliminar">
            <Button icon={<DeleteOutlined />} onClick={() => onDelete(item.key)} size="small" danger />
          </Tooltip>
        </Space>
      </List.Item>
    );
  };

  return (
    <div>
      <h2 className="section-title">{title}</h2>
      {type === 'origin' ? (
        <Radio.Group onChange={(e) => onSelect(e.target.value)} value={selectedKey}>
          <List
            bordered
            dataSource={locations}
            renderItem={renderItem}
          />
        </Radio.Group>
      ) : (
        <List
          bordered
          dataSource={locations}
          renderItem={renderItem}
        />
      )}

      {locations.filter(loc => loc.key !== 'current_location').length < maxItems && (
        <Button
          type="dashed"
          onClick={() => showModal()}
          block
          icon={<PlusOutlined />}
          style={{ marginTop: '1rem' }}
          disabled={!isApiLoaded}
        >
          Añadir {type === 'origin' ? 'Origen' : 'Destino'}
        </Button>
      )}

      <Modal
        title={editingLocation ? `Editar ${type === 'origin' ? 'Origen' : 'Destino'}` : `Nuevo ${type === 'origin' ? 'Origen' : 'Destino'}`}
        open={isModalVisible}
        onOk={handleOk}
        onCancel={handleCancel}
        okText="Guardar"
        cancelText="Cancelar"
      >
        <Form form={form} layout="vertical" name="location_form">
          <Form.Item
            name="address"
            label="Dirección"
            rules={[{ required: true, message: 'Por favor ingrese una dirección' }]}
          >
            <Input ref={autocompleteInput} placeholder="Escriba y seleccione una dirección válida" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default LocationList;
