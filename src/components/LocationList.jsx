import { useRef, useEffect, useState } from 'react';
import { List, Button, Radio, Modal, Form, Space, Tooltip } from 'antd';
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
  
  // CHANGE: This ref will now point to the <gmp-place-autocomplete> element
  const autocompleteInputRef = useRef(null);

  useEffect(() => {
    // The logic now focuses on adding an event listener to the new element
    if (isApiLoaded && isModalVisible && autocompleteInputRef.current) {
      const autocompleteElement = autocompleteInputRef.current;
      
      // Function to handle the change of location
      const handlePlaceChange = (event) => {
        const place = event.detail.place;
        if (place && place.formatted_address) {
          // Update of the value of the antd form manually
          form.setFieldsValue({ address: place.formatted_address });
        }
      };

      // Added the new listener type
      autocompleteElement.addEventListener('gmp-placechange', handlePlaceChange);

      // When editing, the initial value to the element is set
      if (editingLocation) {
        autocompleteElement.value = editingLocation.address;
      } else {
        autocompleteElement.value = ""; // Clean up for "Add New" mode
      }
      
      // Cleanup function to avoid memory leaks
      return () => {
        autocompleteElement.removeEventListener('gmp-placechange', handlePlaceChange);
      };
    }
  }, [isApiLoaded, isModalVisible, editingLocation, form]);


  const showModal = (location = null) => {
    setEditingLocation(location);
    // Now, the initial value of the form will be set to the useEffect 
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
              loading={item.isLoading} // Now assume that can pass a loading state
            />
          </Tooltip>
        </List.Item>
      );
    }

    // For saved origins and destinations
    return (
      <List.Item className="location-item">
        <Space direction="vertical" style={{ alignItems: 'flex-start' }}>
            {type === 'origin' ? <Radio value={item.key}>{item.address}</Radio> : <strong>{item.address}</strong>}
            {item.duration && (
                <div className="result-text">
                    <span>Normal: {item.duration.text}</span>
                    <span style={{ marginLeft: '10px' }} className={item.trafficClassName}>Con Tráfico: {item.durationInTraffic.text}</span>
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
        <Radio.Group onChange={(e) => onSelect(e.target.value)} value={selectedKey} style={{ width: '100%' }}>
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
        destroyOnClose // ensures that the internal state is reset upon shutdown
      >
        <Form form={form} layout="vertical" name="location_form">
          <Form.Item
            name="address"
            label="Dirección"
            rules={[{ required: true, message: 'Por favor, seleccione una dirección válida' }]}
          >
            {/* MAJOR CHANGE:
              Ant Design's <Input> has been replaced with Google's Web Component.
              Now, the reference and a placeholder is passed
            */}
            <gmp-place-autocomplete
              ref={autocompleteInputRef}
              placeholder="Escriba y seleccione una dirección"
            ></gmp-place-autocomplete>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default LocationList;